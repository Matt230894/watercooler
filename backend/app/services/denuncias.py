import random
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Denuncia, Persona
from app.services.frases import _load_frases
from app.services.notify import enviar_notificacion_denuncia
from app.services.rotacion import calcular_apodo, contar_stats, persona_en_turno, ultimo_cambio


def frase_denuncia(**kwargs: str) -> str:
    data = _load_frases()
    pool = data.get("denuncia", ["Denuncia registrada contra {apodo}."])
    template = random.choice(pool)
    result = template
    for key, value in kwargs.items():
        result = result.replace("{" + key + "}", str(value))
    return result


async def denuncia_reciente_misma_persona(
    db: AsyncSession, turno_persona_id: str
) -> bool:
    desde = datetime.utcnow() - timedelta(minutes=settings.denuncia_cooldown_min)
    result = await db.execute(
        select(Denuncia)
        .where(
            Denuncia.turno_persona_id == turno_persona_id,
            Denuncia.created_at >= desde,
        )
        .limit(1)
    )
    return result.scalar_one_or_none() is not None


async def crear_denuncia(
    db: AsyncSession,
    reportante: str | None = None,
    mensaje: str | None = None,
) -> tuple[Denuncia, Persona]:
    turno = await persona_en_turno(db)
    if not turno:
        raise ValueError("No hay turno asignado todavía.")

    if await denuncia_reciente_misma_persona(db, turno.id):
        raise ValueError(
            f"Ya hay una denuncia reciente (esperá {settings.denuncia_cooldown_min} min)."
        )

    stats = await contar_stats(db, turno.id)
    apodo = calcular_apodo(turno, stats["total"], stats["rescates"], 0)

    ultimo = await ultimo_cambio(db)
    horas = 0
    if ultimo:
        horas = int((datetime.utcnow() - ultimo.created_at).total_seconds() / 3600)

    frase = frase_denuncia(nombre=turno.nombre, apodo=apodo, horas=horas)

    denuncia = Denuncia(
        turno_persona_id=turno.id,
        reportante=reportante,
        mensaje=mensaje,
        frase=frase,
    )
    db.add(denuncia)

    cuerpo = (
        f"It's *{turno.nombre}*'s turn ({apodo}) and the cooler wasn't refilled.\n"
        f"~{horas}h since the last change."
    )
    if reportante:
        cuerpo += f"\nReportó: {reportante}"
    if mensaje:
        cuerpo += f"\nMensaje: {mensaje}"
    cuerpo += f"\n\n_{frase}_"

    url_denuncia = f"{settings.app_base_url.rstrip('/')}/denuncia"
    denuncia.notif_enviada = await enviar_notificacion_denuncia(
        f"{settings.app_name} — Cooler report",
        cuerpo,
        url_denuncia,
    )

    await db.commit()
    await db.refresh(denuncia)
    return denuncia, turno


async def listar_denuncias(db: AsyncSession, limit: int = 20) -> list[Denuncia]:
    result = await db.execute(
        select(Denuncia).order_by(Denuncia.created_at.desc()).limit(limit)
    )
    return list(result.scalars().all())
