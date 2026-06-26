import asyncio
import logging
import os
import sys
from datetime import datetime
from pathlib import Path

import httpx

from app.config import settings
from app.database import async_session
from app.services.rotacion import (
    calcular_apodo,
    contar_stats,
    get_ranking,
    persona_en_turno,
    ultimo_cambio,
)

logger = logging.getLogger(__name__)

API = "https://api.telegram.org/bot{token}/{method}"

_lock_handle = None


def _acquire_poller_lock() -> bool:
    """Solo una instancia del backend puede hacer getUpdates a la vez."""
    global _lock_handle
    lock_path = Path(settings.upload_dir) / ".telegram_poller.lock"
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    try:
        f = open(lock_path, "a+", encoding="utf-8")
        if sys.platform == "win32":
            import msvcrt

            msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        f.seek(0)
        f.truncate()
        f.write(str(os.getpid()))
        f.flush()
        _lock_handle = f
        return True
    except OSError:
        return False


def _release_poller_lock() -> None:
    global _lock_handle
    if not _lock_handle:
        return
    try:
        if sys.platform == "win32":
            import msvcrt

            msvcrt.locking(_lock_handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl

            fcntl.flock(_lock_handle.fileno(), fcntl.LOCK_UN)
        _lock_handle.close()
    except OSError:
        pass
    _lock_handle = None


def _habilitado() -> bool:
    return bool(settings.telegram_bot_token)


async def _api(method: str, **kwargs) -> dict:
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post(
            API.format(token=settings.telegram_bot_token, method=method),
            json=kwargs,
        )
        data = r.json()
        if not data.get("ok"):
            logger.warning("Telegram %s falló: %s", method, data)
        return data


async def preparar_bot() -> dict:
    """Quita webhook (bloquea getUpdates) y valida el token."""
    me = await _api("getMe")
    if not me.get("ok"):
        return {"ok": False, "error": me.get("description", "token inválido")}

    await _api("deleteWebhook", drop_pending_updates=False)
    wh = await _api("getWebhookInfo")

    user = me.get("result", {})
    info = wh.get("result", {})
    return {
        "ok": True,
        "username": user.get("username"),
        "bot_id": user.get("id"),
        "webhook_url": info.get("url") or "",
    }


async def enviar_telegram(
    texto: str,
    chat_id: str | int | None = None,
    *,
    parse_mode: str | None = "Markdown",
) -> bool:
    cid = chat_id if chat_id is not None else settings.telegram_chat_id
    if not settings.telegram_bot_token or cid is None or cid == "":
        logger.warning("Telegram: sin token o chat_id para enviar")
        return False

    payload: dict = {
        "chat_id": cid,
        "text": texto,
        "disable_web_page_preview": True,
    }
    if parse_mode:
        payload["parse_mode"] = parse_mode

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(
                API.format(token=settings.telegram_bot_token, method="sendMessage"),
                json=payload,
            )
            data = r.json()
            if data.get("ok"):
                return True

            if parse_mode:
                payload.pop("parse_mode", None)
                r2 = await client.post(
                    API.format(token=settings.telegram_bot_token, method="sendMessage"),
                    json=payload,
                )
                if r2.json().get("ok"):
                    return True

            logger.warning("Telegram sendMessage falló: %s", data)
            return False
    except Exception as e:
        logger.warning("Telegram error: %s", e)
        return False


async def notificar_denuncia(titulo: str, cuerpo: str, url_app: str) -> bool:
    texto = f"🚨 *{titulo}*\n\n{cuerpo}\n\n🔗 {url_app}"
    return await enviar_telegram(texto)


async def notificar_cambio(
    nombre: str,
    frase: str,
    en_turno: bool,
    puntos: int,
) -> bool:
    modo = "en turno" if en_turno else "rescate"
    texto = (
        f"✅ *{nombre}* refilled the cooler ({modo})\n"
        f"+{puntos} pts\n\n"
        f"_{frase}_"
    )
    return await enviar_telegram(texto)


def _cmd(text: str) -> str:
    base = text.strip().split()[0].split("@")[0].lower()
    return base


def _chat_permitido(chat_id: str) -> bool:
    if not settings.telegram_chat_id:
        return True
    return str(chat_id) == str(settings.telegram_chat_id)


async def _respuesta_turno() -> str:
    async with async_session() as db:
        turno = await persona_en_turno(db)
        if not turno:
            return "No hay turno asignado todavía. Cargá personas en Admin."
        stats = await contar_stats(db, turno.id)
        apodo = calcular_apodo(turno, stats["total"], stats["rescates"], 0)
        return f"🚰 Le toca a *{turno.nombre}* ({apodo})"


async def _respuesta_ranking() -> str:
    async with async_session() as db:
        ranking = await get_ranking(db)
        if not ranking:
            return "No hay nadie en el ranking todavía."
        lineas = [f"🏆 *{settings.app_name} ranking*\n"]
        for i, p in enumerate(ranking[:5], start=1):
            stats = await contar_stats(db, p.id)
            apodo = calcular_apodo(p, stats["total"], stats["rescates"], 0)
            lineas.append(f"{i}. {p.nombre} ({apodo}) — {p.puntos} pts")
        return "\n".join(lineas)


async def _respuesta_ultimo() -> str:
    async with async_session() as db:
        ultimo = await ultimo_cambio(db)
        if not ultimo:
            return "Todavía no hubo ningún cambio registrado."
        from app.models import Persona

        p = await db.get(Persona, ultimo.persona_id)
        nombre = p.nombre if p else "?"
        horas = int((datetime.utcnow() - ultimo.created_at).total_seconds() / 3600)
        return (
            f"📸 Último cambio: *{nombre}*\n"
            f"Hace ~{horas}h · +{ultimo.puntos} pts\n"
            f"_{ultimo.frase}_"
        )


async def _manejar_mensaje(message: dict) -> None:
    text = message.get("text") or ""
    if not text.startswith("/"):
        return

    chat_id = message["chat"]["id"]
    cmd = _cmd(text)

    if cmd in ("/start", "/help", "/ayuda"):
        await enviar_telegram(
            f"🚰 {settings.app_name}\n\n"
            "/turno — quién le toca\n"
            "/ranking — top puntos\n"
            "/ultimo — último cambio\n"
            "/chatid — ID de este chat (para el .env)\n\n"
            "Denuncias y cambios también avisan acá si está configurado.",
            chat_id=chat_id,
            parse_mode=None,
        )
        return

    if cmd == "/chatid":
        await enviar_telegram(
            f"📋 Chat ID de este chat:\n{chat_id}\n\n"
            "Copialo en TELEGRAM_CHAT_ID del .env del backend y reiniciá.",
            chat_id=chat_id,
            parse_mode=None,
        )
        return

    if not _chat_permitido(str(chat_id)):
        return

    if cmd == "/turno":
        await enviar_telegram(await _respuesta_turno(), chat_id=chat_id)
    elif cmd == "/ranking":
        await enviar_telegram(await _respuesta_ranking(), chat_id=chat_id)
    elif cmd == "/ultimo":
        await enviar_telegram(await _respuesta_ultimo(), chat_id=chat_id)


async def _manejar_update(update: dict) -> None:
    if "message" in update:
        await _manejar_mensaje(update["message"])
        return

    member = update.get("my_chat_member")
    if member and member.get("new_chat_member", {}).get("status") in ("member", "administrator"):
        chat = member["chat"]
        chat_id = chat["id"]
        title = chat.get("title") or chat.get("first_name") or "chat"
        await enviar_telegram(
            f"{settings.app_name} connected in: {title}\n"
            f"Chat ID: {chat_id}\n\n"
            "Copiá ese número en TELEGRAM_CHAT_ID del .env y reiniciá el backend.",
            chat_id=chat_id,
            parse_mode=None,
        )


async def telegram_poller() -> None:
    if not _habilitado() or not settings.telegram_polling:
        logger.warning("Telegram bot: sin token o polling deshabilitado")
        return

    if not _acquire_poller_lock():
        logger.warning(
            "Telegram bot: otra instancia ya hace polling. "
            "Cerrá backends duplicados (dejá solo UNA terminal uvicorn en el puerto 8000)."
        )
        return

    try:
        prep = await preparar_bot()
        if not prep.get("ok"):
            logger.error("Telegram bot: no arrancó — %s", prep.get("error"))
            return

        username = prep.get("username", "?")
        logger.warning(
            "Telegram bot: polling OK — @%s (mandá /start o /chatid en privado o al grupo)",
            username,
        )
        offset = 0
        conflict_streak = 0

        while True:
            try:
                async with httpx.AsyncClient(timeout=40) as client:
                    r = await client.get(
                        API.format(token=settings.telegram_bot_token, method="getUpdates"),
                        params={
                            "offset": offset,
                            "timeout": 25,
                            "allowed_updates": ["message", "my_chat_member"],
                        },
                    )
                    data = r.json()
                    if not data.get("ok"):
                        if data.get("error_code") == 409:
                            conflict_streak += 1
                            logger.error(
                                "Telegram 409: otra instancia compite por getUpdates. "
                                "Cerrá TODAS las terminales uvicorn y dejá una sola."
                            )
                            if conflict_streak >= 3:
                                logger.error("Telegram bot: polling abortado por conflictos repetidos.")
                                break
                            await asyncio.sleep(15)
                        else:
                            logger.warning("getUpdates falló: %s", data)
                            await asyncio.sleep(5)
                        continue

                    conflict_streak = 0
                    for update in data.get("result", []):
                        offset = update["update_id"] + 1
                        try:
                            await _manejar_update(update)
                        except Exception as e:
                            logger.warning("Error procesando update Telegram: %s", e)

            except asyncio.CancelledError:
                logger.warning("Telegram bot: polling detenido")
                break
            except Exception as e:
                logger.warning("Telegram poller error: %s", e)
                await asyncio.sleep(5)
    finally:
        _release_poller_lock()


async def enviar_prueba() -> bool:
    return await enviar_telegram(
        f"✅ *{settings.app_name}* — test notification OK.\n"
        "El bot está vivo, che."
    )
