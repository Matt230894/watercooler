from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import EstadoBidon, Persona
from app.services.rotacion import ultimo_cambio

SINGLETON_ID = "estado-bidon"


async def ensure_estado_bidon(db: AsyncSession) -> EstadoBidon:
    estado = await db.get(EstadoBidon, SINGLETON_ID)
    if estado is None:
        estado = EstadoBidon(id=SINGLETON_ID, nivel=100)
        db.add(estado)
        await db.commit()
        await db.refresh(estado)
    return estado


async def get_estado_bidon(db: AsyncSession) -> EstadoBidon:
    return await ensure_estado_bidon(db)


async def actualizar_nivel(
    db: AsyncSession,
    nivel: int,
    persona_id: str | None = None,
) -> EstadoBidon:
    nivel = max(0, min(100, nivel))
    estado = await ensure_estado_bidon(db)
    estado.nivel = nivel
    estado.updated_by_persona_id = persona_id
    estado.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(estado)
    return estado


async def reset_nivel_bidon(db: AsyncSession) -> EstadoBidon:
    return await actualizar_nivel(db, 100, None)


def cooldown_info(ultimo_at: datetime) -> dict:
    hasta = ultimo_at + timedelta(hours=settings.cambio_cooldown_horas)
    ahora = datetime.utcnow()
    activo = ahora < hasta
    restante = max(0, int((hasta - ahora).total_seconds()))
    return {
        "activo": activo,
        "cooldown_hasta": hasta if activo else None,
        "segundos_restantes": restante if activo else 0,
    }


async def estado_cambio(db: AsyncSession) -> dict:
    ultimo = await ultimo_cambio(db)
    estado = await get_estado_bidon(db)
    if ultimo is None:
        return {
            "puede_cambiar": True,
            "cooldown_activo": False,
            "cooldown_hasta": None,
            "segundos_restantes": 0,
            "override_por_nivel": False,
        }
    info = cooldown_info(ultimo.created_at)
    override = estado.nivel <= 0
    puede = not info["activo"] or override
    return {
        "puede_cambiar": puede,
        "cooldown_activo": info["activo"],
        "cooldown_hasta": info["cooldown_hasta"],
        "segundos_restantes": info["segundos_restantes"],
        "override_por_nivel": override and info["activo"],
    }


async def nombre_actualizador(db: AsyncSession, persona_id: str | None) -> str | None:
    if not persona_id:
        return None
    p = await db.get(Persona, persona_id)
    return p.nombre if p else None
