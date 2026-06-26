import uuid
from pathlib import Path

import bcrypt
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import RequireAdmin, RequirePersona, crear_token_persona
from app.config import settings
from app.database import get_db
from app.models import Cambio, Denuncia, Logro, Persona
from app.schemas import (
    BidonNivelUpdate,
    CambioOut,
    DashboardOut,
    DenunciaCreate,
    DenunciaOut,
    FrasesUpdate,
    LogroOut,
    PersonaCreate,
    PersonaLoginNombreRequest,
    PersonaLoginRequest,
    PersonaLoginResponse,
    PersonaOut,
    PersonaRegistro,
    PersonaUpdate,
    PerfilOut,
    PerfilUpdate,
    QrInfoOut,
)
from app.services.bidon import (
    actualizar_nivel,
    ensure_estado_bidon,
    estado_cambio,
    get_estado_bidon,
    nombre_actualizador,
    reset_nivel_bidon,
)
from app.services.denuncias import crear_denuncia, listar_denuncias
from app.services.frases import banner_del_dia, frase_random, get_frases_for_edit, save_frases
from app.services.notify import enviar_notificacion_cambio
from app.services.telegram_bot import enviar_prueba, preparar_bot
from app.services.rotacion import (
    calcular_apodo,
    contar_stats,
    crear_ciclo,
    ensure_ciclo,
    get_ranking,
    get_wall_of_shame,
    persona_en_turno,
    registrar_cambio,
    ultimo_cambio,
)

router = APIRouter(prefix="/api", tags=["watercooler"])

UPLOAD_PATH = Path(settings.upload_dir)
UPLOAD_PATH.mkdir(parents=True, exist_ok=True)


@router.get("/branding")
async def branding() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "tagline": settings.app_tagline,
    }


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(pin.encode(), bcrypt.gensalt()).decode()


def verify_pin(pin: str, pin_hash: str) -> bool:
    return bcrypt.checkpw(pin.encode(), pin_hash.encode())


def _persona_out(p: Persona, apodo_auto: str | None = None) -> PersonaOut:
    return PersonaOut(
        id=p.id,
        nombre=p.nombre,
        apodo=p.apodo,
        avatar_url=p.avatar_url,
        activo=p.activo,
        shame_disabled=p.shame_disabled,
        puntos=p.puntos,
        racha_actual=p.racha_actual,
        racha_max=p.racha_max,
        apodo_auto=apodo_auto,
    )


async def _enrich_persona(db: AsyncSession, p: Persona) -> PersonaOut:
    stats = await contar_stats(db, p.id)
    apodo = calcular_apodo(p, stats["total"], stats["rescates"], 0)
    return _persona_out(p, apodo)


def _cambio_out(c: Cambio, nombre: str) -> CambioOut:
    return CambioOut(
        id=c.id,
        persona_id=c.persona_id,
        persona_nombre=nombre,
        en_turno=c.en_turno,
        foto_url=c.foto_url,
        frase=c.frase,
        puntos=c.puntos,
        created_at=c.created_at,
    )


async def _perfil_out(db: AsyncSession, persona: Persona) -> PerfilOut:
    stats = await contar_stats(db, persona.id)
    enriched = await _enrich_persona(db, persona)
    result = await db.execute(
        select(Logro)
        .where(Logro.persona_id == persona.id)
        .order_by(Logro.created_at.desc())
    )
    logros = list(result.scalars().all())
    return PerfilOut(
        persona=enriched,
        total_cambios=stats["total"],
        cambios_en_turno=stats["en_turno"],
        rescates=stats["rescates"],
        logros=[
            LogroOut(
                id=l.id,
                persona_id=l.persona_id,
                tipo=l.tipo,
                frase=l.frase,
                created_at=l.created_at,
            )
            for l in logros
        ],
    )


async def _guardar_avatar(persona: Persona, foto: UploadFile) -> str:
    ext = Path(foto.filename or "img.jpg").suffix or ".jpg"
    name = f"avatar_{persona.id}{ext}"
    path = UPLOAD_PATH / name
    content = await foto.read()
    path.write_bytes(content)
    return f"/uploads/{name}"


@router.get("/perfil/me", response_model=PerfilOut)
async def mi_perfil(
    persona: RequirePersona,
    db: AsyncSession = Depends(get_db),
) -> PerfilOut:
    return await _perfil_out(db, persona)


@router.get("/perfil/{persona_id}", response_model=PerfilOut)
async def perfil_publico(
    persona_id: str,
    db: AsyncSession = Depends(get_db),
) -> PerfilOut:
    persona = await db.get(Persona, persona_id)
    if not persona or not persona.activo:
        raise HTTPException(404, "Persona no encontrada")
    return await _perfil_out(db, persona)


@router.patch("/perfil/me", response_model=PerfilOut)
async def actualizar_mi_perfil(
    body: PerfilUpdate,
    persona: RequirePersona,
    db: AsyncSession = Depends(get_db),
) -> PerfilOut:
    if body.apodo is not None:
        persona.apodo = body.apodo.strip() or None
    await db.commit()
    await db.refresh(persona)
    return await _perfil_out(db, persona)


@router.post("/perfil/me/avatar", response_model=PerfilOut)
async def subir_mi_avatar(
    persona: RequirePersona,
    foto: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> PerfilOut:
    persona.avatar_url = await _guardar_avatar(persona, foto)
    await db.commit()
    await db.refresh(persona)
    return await _perfil_out(db, persona)


@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(db: AsyncSession = Depends(get_db)) -> DashboardOut:
    turno_p = await persona_en_turno(db)
    turno = await _enrich_persona(db, turno_p) if turno_p else None

    ultimo = await ultimo_cambio(db)
    ultimo_out = None
    if ultimo:
        p = await db.get(Persona, ultimo.persona_id)
        ultimo_out = _cambio_out(ultimo, p.nombre if p else "?")

    shame_raw = await get_wall_of_shame(db)
    shame = []
    for item in shame_raw:
        p = item["persona"]
        enriched = await _enrich_persona(db, p)
        shame.append(
            {
                "persona": enriched.model_dump(),
                "horas": item["horas"],
                "frase": item["frase"],
            }
        )

    ranking = await get_ranking(db)
    top3 = []
    for p in ranking[:3]:
        top3.append(await _enrich_persona(db, p))

    banner = banner_del_dia(nombre=turno_p.nombre if turno_p else "nadie")

    estado_bidon = await get_estado_bidon(db)
    cambio_state = await estado_cambio(db)
    actualizado_por = await nombre_actualizador(db, estado_bidon.updated_by_persona_id)

    denuncias_raw = await listar_denuncias(db, limit=5)
    denuncias_out: list[DenunciaOut] = []
    for d in denuncias_raw:
        p = await db.get(Persona, d.turno_persona_id)
        enriched = await _enrich_persona(db, p) if p else None
        denuncias_out.append(
            DenunciaOut(
                id=d.id,
                turno_persona_id=d.turno_persona_id,
                turno_nombre=p.nombre if p else "?",
                turno_apodo=enriched.apodo_auto if enriched else None,
                reportante=d.reportante,
                mensaje=d.mensaje,
                frase=d.frase,
                notif_enviada=d.notif_enviada,
                created_at=d.created_at,
            )
        )

    return DashboardOut(
        banner=banner,
        turno=turno,
        ultimo_cambio=ultimo_out,
        shame=shame,
        ranking_top3=top3,
        denuncias_recientes=denuncias_out,
        bidon_nivel=estado_bidon.nivel,
        bidon_actualizado_por=actualizado_por,
        puede_cambiar=cambio_state["puede_cambiar"],
        cooldown_activo=cambio_state["cooldown_activo"],
        cooldown_hasta=cambio_state["cooldown_hasta"],
        segundos_restantes=cambio_state["segundos_restantes"],
        override_por_nivel=cambio_state["override_por_nivel"],
    )


@router.patch("/bidon/nivel")
async def actualizar_nivel_bidon(
    body: BidonNivelUpdate,
    db: AsyncSession = Depends(get_db),
) -> dict:
    if body.persona_id:
        p = await db.get(Persona, body.persona_id)
        if not p or not p.activo:
            raise HTTPException(404, "Persona no encontrada")
    estado = await actualizar_nivel(db, body.nivel, body.persona_id)
    nombre = await nombre_actualizador(db, estado.updated_by_persona_id)
    cambio_state = await estado_cambio(db)
    return {
        "nivel": estado.nivel,
        "actualizado_por": nombre,
        "updated_at": estado.updated_at,
        **cambio_state,
    }


@router.get("/personas", response_model=list[PersonaOut])
async def listar_personas(db: AsyncSession = Depends(get_db)) -> list[PersonaOut]:
    result = await db.execute(select(Persona).order_by(Persona.nombre))
    personas = list(result.scalars().all())
    return [await _enrich_persona(db, p) for p in personas]


@router.post("/personas/login", response_model=PersonaLoginResponse)
async def login_persona(
    body: PersonaLoginRequest,
    db: AsyncSession = Depends(get_db),
) -> PersonaLoginResponse:
    persona = await db.get(Persona, body.persona_id)
    if not persona or not persona.activo:
        raise HTTPException(404, "Persona no encontrada")
    if not verify_pin(body.pin, persona.pin_hash):
        raise HTTPException(
            400,
            detail={"mensaje": frase_random("error_pin"), "codigo": "pin_invalido"},
        )
    token = crear_token_persona(persona.id, persona.nombre)
    return PersonaLoginResponse(
        access_token=token,
        persona=await _enrich_persona(db, persona),
    )


@router.post("/personas/login-nombre", response_model=PersonaLoginResponse)
async def login_persona_por_nombre(
    body: PersonaLoginNombreRequest,
    db: AsyncSession = Depends(get_db),
) -> PersonaLoginResponse:
    result = await db.execute(
        select(Persona).where(
            Persona.nombre == body.nombre.strip(),
            Persona.activo.is_(True),
        )
    )
    persona = result.scalar_one_or_none()
    if not persona:
        raise HTTPException(404, "No hay nadie con ese nombre. ¿Querés crear cuenta?")
    if not verify_pin(body.pin, persona.pin_hash):
        raise HTTPException(
            400,
            detail={"mensaje": frase_random("error_pin"), "codigo": "pin_invalido"},
        )
    token = crear_token_persona(persona.id, persona.nombre)
    return PersonaLoginResponse(
        access_token=token,
        persona=await _enrich_persona(db, persona),
    )


@router.post("/personas/registro", response_model=PersonaLoginResponse)
async def registro_persona(
    body: PersonaRegistro,
    db: AsyncSession = Depends(get_db),
) -> PersonaLoginResponse:
    if not settings.allow_public_registro:
        raise HTTPException(403, "El registro público está deshabilitado. Pedile al admin.")

    existe = await db.execute(
        select(Persona).where(Persona.nombre == body.nombre.strip(), Persona.activo.is_(True))
    )
    if existe.scalar_one_or_none():
        raise HTTPException(400, "Ya hay alguien con ese nombre. Elegí otro o pedile al admin.")

    persona = Persona(
        nombre=body.nombre.strip(),
        apodo=body.apodo.strip() if body.apodo else None,
        pin_hash=hash_pin(body.pin),
        activo=True,
    )
    db.add(persona)
    await db.commit()
    await db.refresh(persona)

    activas = await db.execute(select(Persona).where(Persona.activo.is_(True)))
    if len(list(activas.scalars().all())) >= 2:
        await ensure_ciclo(db)

    token = crear_token_persona(persona.id, persona.nombre)
    return PersonaLoginResponse(
        access_token=token,
        persona=await _enrich_persona(db, persona),
    )


@router.post("/personas", response_model=PersonaOut)
async def crear_persona(
    body: PersonaCreate,
    _admin: RequireAdmin,
    db: AsyncSession = Depends(get_db),
) -> PersonaOut:
    persona = Persona(
        nombre=body.nombre,
        apodo=body.apodo,
        pin_hash=hash_pin(body.pin),
        activo=body.activo,
    )
    db.add(persona)
    await db.commit()
    await db.refresh(persona)

    activas = await db.execute(
        select(Persona).where(Persona.activo.is_(True))
    )
    if len(list(activas.scalars().all())) >= 2:
        await ensure_ciclo(db)

    return await _enrich_persona(db, persona)


@router.patch("/personas/{persona_id}", response_model=PersonaOut)
async def actualizar_persona(
    persona_id: str,
    body: PersonaUpdate,
    _admin: RequireAdmin,
    db: AsyncSession = Depends(get_db),
) -> PersonaOut:
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona no encontrada")

    if body.nombre is not None:
        persona.nombre = body.nombre
    if body.apodo is not None:
        persona.apodo = body.apodo
    if body.pin is not None:
        persona.pin_hash = hash_pin(body.pin)
    if body.activo is not None:
        persona.activo = body.activo
    if body.shame_disabled is not None:
        persona.shame_disabled = body.shame_disabled

    await db.commit()
    await db.refresh(persona)
    return await _enrich_persona(db, persona)


@router.delete("/personas/{persona_id}")
async def eliminar_persona(
    persona_id: str,
    _admin: RequireAdmin,
    db: AsyncSession = Depends(get_db),
) -> dict:
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona no encontrada")

    nombre = persona.nombre
    await db.execute(delete(Logro).where(Logro.persona_id == persona_id))
    await db.execute(delete(Cambio).where(Cambio.persona_id == persona_id))
    await db.execute(delete(Denuncia).where(Denuncia.turno_persona_id == persona_id))
    await db.delete(persona)
    await db.commit()

    activas = await db.execute(select(Persona).where(Persona.activo.is_(True)))
    if len(list(activas.scalars().all())) >= 1:
        await crear_ciclo(db)

    return {"ok": True, "mensaje": f"{nombre} borrado de la base."}


@router.post("/personas/{persona_id}/avatar", response_model=PersonaOut)
async def subir_avatar(
    persona_id: str,
    _admin: RequireAdmin,
    foto: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> PersonaOut:
    persona = await db.get(Persona, persona_id)
    if not persona:
        raise HTTPException(404, "Persona no encontrada")

    persona.avatar_url = await _guardar_avatar(persona, foto)
    await db.commit()
    await db.refresh(persona)
    return await _enrich_persona(db, persona)


@router.post("/cambios")
async def crear_cambio(
    persona_id: str = Form(...),
    pin: str = Form(...),
    foto: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> dict:
    persona = await db.get(Persona, persona_id)
    if not persona or not persona.activo:
        raise HTTPException(404, "Persona no encontrada")

    if not verify_pin(pin, persona.pin_hash):
        from app.services.frases import frase_random

        raise HTTPException(
            400,
            detail={"mensaje": frase_random("error_pin"), "codigo": "pin_invalido"},
        )

    cambio_state = await estado_cambio(db)
    if not cambio_state["puede_cambiar"]:
        horas = settings.cambio_cooldown_horas
        raise HTTPException(
            429,
            detail={
                "mensaje": f"Todavía no pasaron las {horas}h desde el último cambio. Bajá el nivel del bidón a 0 si está vacío.",
                "codigo": "cooldown_cambio",
                "cooldown_hasta": cambio_state["cooldown_hasta"].isoformat()
                if cambio_state["cooldown_hasta"]
                else None,
                "segundos_restantes": cambio_state["segundos_restantes"],
            },
        )

    ext = Path(foto.filename or "foto.jpg").suffix or ".jpg"
    name = f"cambio_{uuid.uuid4().hex}{ext}"
    path = UPLOAD_PATH / name
    content = await foto.read()
    path.write_bytes(content)
    foto_url = f"/uploads/{name}"

    cambio, logros, frase_ciclo = await registrar_cambio(db, persona, foto_url)
    await reset_nivel_bidon(db)

    await enviar_notificacion_cambio(
        persona.nombre, cambio.frase, cambio.en_turno, cambio.puntos
    )

    return {
        "cambio": _cambio_out(cambio, persona.nombre),
        "logros": [
            LogroOut(
                id=l.id,
                persona_id=l.persona_id,
                tipo=l.tipo,
                frase=l.frase,
                created_at=l.created_at,
            )
            for l in logros
        ],
        "frase_ciclo": frase_ciclo,
    }


@router.get("/cambios", response_model=list[CambioOut])
async def historial(
    limit: int = 30,
    db: AsyncSession = Depends(get_db),
) -> list[CambioOut]:
    result = await db.execute(
        select(Cambio).order_by(Cambio.created_at.desc()).limit(limit)
    )
    cambios = list(result.scalars().all())
    out = []
    for c in cambios:
        p = await db.get(Persona, c.persona_id)
        out.append(_cambio_out(c, p.nombre if p else "?"))
    return out


@router.get("/ranking", response_model=list[PersonaOut])
async def ranking(db: AsyncSession = Depends(get_db)) -> list[PersonaOut]:
    personas = await get_ranking(db)
    return [await _enrich_persona(db, p) for p in personas]


@router.get("/logros/{persona_id}", response_model=list[LogroOut])
async def logros_persona(
    persona_id: str,
    db: AsyncSession = Depends(get_db),
) -> list[LogroOut]:
    result = await db.execute(
        select(Logro)
        .where(Logro.persona_id == persona_id)
        .order_by(Logro.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("/ciclos/nuevo")
async def nuevo_ciclo(
    _admin: RequireAdmin,
    db: AsyncSession = Depends(get_db),
) -> dict:
    ciclo = await crear_ciclo(db)
    from app.services.frases import frase_random

    return {
        "numero_ciclo": ciclo.numero_ciclo,
        "frase": frase_random("ciclo", n=ciclo.numero_ciclo),
    }


@router.get("/frases")
async def obtener_frases(_admin: RequireAdmin) -> dict:
    return get_frases_for_edit()


@router.put("/frases")
async def actualizar_frases(body: FrasesUpdate, _admin: RequireAdmin) -> dict:
    try:
        save_frases(body.frases)
    except (TypeError, ValueError, OSError) as e:
        raise HTTPException(400, f"No se pudo guardar: {e}") from e
    return {"ok": True, "mensaje": "Frases actualizadas. Si, pué."}


@router.get("/qr-info", response_model=QrInfoOut)
async def qr_info() -> QrInfoOut:
    base = settings.app_base_url.rstrip("/")
    return QrInfoOut(
        base_url=base,
        url_acceso=f"{base}/",
        url_denuncia=f"{base}/denuncia",
        telegram_configurado=bool(settings.telegram_bot_token and settings.telegram_chat_id),
        webhook_configurado=bool(settings.webhook_url),
    )


@router.get("/telegram/status")
async def telegram_status(_admin: RequireAdmin) -> dict:
    if not settings.telegram_bot_token:
        return {"ok": False, "error": "Falta TELEGRAM_BOT_TOKEN en .env"}
    info = await preparar_bot()
    return {
        **info,
        "chat_id_configurado": bool(settings.telegram_chat_id),
        "polling": settings.telegram_polling,
    }


@router.post("/telegram/test")
async def telegram_test(_admin: RequireAdmin) -> dict:
    if not settings.telegram_bot_token:
        raise HTTPException(400, "Falta TELEGRAM_BOT_TOKEN en el .env del servidor")
    if not settings.telegram_chat_id:
        raise HTTPException(
            400,
            "Falta TELEGRAM_CHAT_ID. Mandá /chatid al bot en el grupo y copiá el ID al .env",
        )
    ok = await enviar_prueba()
    if not ok:
        raise HTTPException(502, "No se pudo enviar. Revisá token, chat_id y que el bot esté en el grupo.")
    return {"ok": True, "mensaje": "Prueba enviada al grupo de Telegram."}


@router.post("/denuncias", response_model=DenunciaOut)
async def registrar_denuncia(
    body: DenunciaCreate,
    db: AsyncSession = Depends(get_db),
) -> DenunciaOut:
    try:
        denuncia, turno = await crear_denuncia(db, body.reportante, body.mensaje)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e

    enriched = await _enrich_persona(db, turno)
    return DenunciaOut(
        id=denuncia.id,
        turno_persona_id=denuncia.turno_persona_id,
        turno_nombre=turno.nombre,
        turno_apodo=enriched.apodo_auto,
        reportante=denuncia.reportante,
        mensaje=denuncia.mensaje,
        frase=denuncia.frase,
        notif_enviada=denuncia.notif_enviada,
        created_at=denuncia.created_at,
    )


@router.get("/denuncias", response_model=list[DenunciaOut])
async def historial_denuncias(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
) -> list[DenunciaOut]:
    items = await listar_denuncias(db, limit)
    out: list[DenunciaOut] = []
    for d in items:
        p = await db.get(Persona, d.turno_persona_id)
        enriched = await _enrich_persona(db, p) if p else None
        out.append(
            DenunciaOut(
                id=d.id,
                turno_persona_id=d.turno_persona_id,
                turno_nombre=p.nombre if p else "?",
                turno_apodo=enriched.apodo_auto if enriched else None,
                reportante=d.reportante,
                mensaje=d.mensaje,
                frase=d.frase,
                notif_enviada=d.notif_enviada,
                created_at=d.created_at,
            )
        )
    return out
