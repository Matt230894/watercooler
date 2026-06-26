import logging

import httpx

from app.config import settings
from app.services.telegram_bot import notificar_cambio, notificar_denuncia as tg_denuncia

logger = logging.getLogger(__name__)


async def enviar_notificacion_denuncia(
    titulo: str,
    cuerpo: str,
    url_app: str,
) -> bool:
    enviada = False

    if settings.telegram_bot_token and settings.telegram_chat_id:
        if await tg_denuncia(titulo, cuerpo, url_app):
            enviada = True

    if settings.webhook_url:
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                r = await client.post(
                    settings.webhook_url,
                    json={"titulo": titulo, "cuerpo": cuerpo, "url": url_app, "tipo": "denuncia"},
                )
                if r.is_success:
                    enviada = True
        except Exception as e:
            logger.warning("Webhook error: %s", e)

    return enviada


async def enviar_notificacion_cambio(
    nombre: str,
    frase: str,
    en_turno: bool,
    puntos: int,
) -> bool:
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        return False
    return await notificar_cambio(nombre, frase, en_turno, puntos)
