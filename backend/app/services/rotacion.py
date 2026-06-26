import json
import random
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Cambio, Ciclo, Logro, Persona
from app.services.frases import frase_diesel, frase_random


PUNTOS_EN_TURNO = 10
PUNTOS_RESCATE = 5


async def get_personas_activas(db: AsyncSession) -> list[Persona]:
    result = await db.execute(
        select(Persona).where(Persona.activo.is_(True)).order_by(Persona.nombre)
    )
    return list(result.scalars().all())


async def get_ciclo_activo(db: AsyncSession) -> Ciclo | None:
    result = await db.execute(select(Ciclo).where(Ciclo.activo.is_(True)).limit(1))
    return result.scalar_one_or_none()


async def crear_ciclo(db: AsyncSession) -> Ciclo:
    activo = await get_ciclo_activo(db)
    numero = 1
    if activo:
        activo.activo = False
        numero = activo.numero_ciclo + 1

    personas = await get_personas_activas(db)
    ids = [p.id for p in personas]
    random.shuffle(ids)

    ciclo = Ciclo(
        orden=json.dumps(ids),
        indice_actual=0,
        numero_ciclo=numero,
        activo=True,
    )
    db.add(ciclo)
    await db.commit()
    await db.refresh(ciclo)
    return ciclo


async def ensure_ciclo(db: AsyncSession) -> Ciclo:
    ciclo = await get_ciclo_activo(db)
    if ciclo is None:
        return await crear_ciclo(db)
    orden = json.loads(ciclo.orden)
    if not orden:
        return await crear_ciclo(db)
    return ciclo


def orden_lista(ciclo: Ciclo) -> list[str]:
    return json.loads(ciclo.orden)


async def get_persona_by_id(db: AsyncSession, persona_id: str) -> Persona | None:
    result = await db.execute(select(Persona).where(Persona.id == persona_id))
    return result.scalar_one_or_none()


async def persona_en_turno(db: AsyncSession) -> Persona | None:
    personas = await get_personas_activas(db)
    if not personas:
        return None

    ciclo = await ensure_ciclo(db)
    orden = orden_lista(ciclo)
    if not orden or ciclo.indice_actual >= len(orden):
        ciclo = await crear_ciclo(db)
        orden = orden_lista(ciclo)
    if not orden:
        return None
    return await get_persona_by_id(db, orden[ciclo.indice_actual])


async def ultimo_cambio(db: AsyncSession) -> Cambio | None:
    result = await db.execute(
        select(Cambio).order_by(Cambio.created_at.desc()).limit(1)
    )
    return result.scalar_one_or_none()


def calcular_apodo(persona: Persona, total_cambios: int, rescates: int, turnos_perdidos: int) -> str:
    if persona.apodo:
        return persona.apodo
    if total_cambios == 0:
        return "Rookie"
    if turnos_perdidos >= 3:
        return "Slacker"
    if rescates >= 5:
        return "Rescuer"
    if persona.racha_actual >= 5:
        return "Streak keeper"
    if total_cambios >= 20:
        return "Hall of fame"
    if persona.racha_actual >= 3:
        return "On a roll"
    return persona.nombre.split()[0]


async def contar_stats(db: AsyncSession, persona_id: str) -> dict[str, int]:
    result = await db.execute(select(Cambio).where(Cambio.persona_id == persona_id))
    cambios = list(result.scalars().all())
    return {
        "total": len(cambios),
        "rescates": sum(1 for c in cambios if not c.en_turno),
        "en_turno": sum(1 for c in cambios if c.en_turno),
    }


async def evaluar_logros(
    db: AsyncSession, persona: Persona, en_turno: bool, stats: dict[str, int]
) -> list[Logro]:
    nuevos: list[Logro] = []
    existentes = await db.execute(
        select(Logro.tipo).where(Logro.persona_id == persona.id)
    )
    tipos = set(existentes.scalars().all())

    checks: list[tuple[str, bool]] = [
        ("primera_gota", stats["total"] == 1),
        ("racha_3", persona.racha_actual >= 3 and "racha_3" not in tipos),
        ("salvador", stats["rescates"] >= 5 and "salvador" not in tipos),
        ("leyenda_estero", stats["total"] >= 20 and "leyenda_estero" not in tipos),
        ("changui", stats["rescates"] >= 3 and "changui" not in tipos),
    ]

    for tipo, condicion in checks:
        if condicion and tipo not in tipos:
            frase = frase_random("badge", tipo=tipo)
            logro = Logro(persona_id=persona.id, tipo=tipo, frase=frase)
            db.add(logro)
            nuevos.append(logro)
            tipos.add(tipo)

    if persona.puntos >= 100 and "rey_bidon" not in tipos:
        frase = frase_random("badge", tipo="rey_bidon")
        logro = Logro(persona_id=persona.id, tipo="rey_bidon", frase=frase)
        db.add(logro)
        nuevos.append(logro)

    return nuevos


async def registrar_cambio(
    db: AsyncSession, persona: Persona, foto_url: str, usar_diesel: bool = False
) -> tuple[Cambio, list[Logro], str | None]:
    ciclo = await ensure_ciclo(db)
    orden = orden_lista(ciclo)
    turno_id = orden[ciclo.indice_actual] if ciclo.indice_actual < len(orden) else None
    en_turno = turno_id == persona.id

    turno_persona = await get_persona_by_id(db, turno_id) if turno_id else None
    apodo = calcular_apodo(persona, 0, 0, 0)
    turno_nombre = turno_persona.nombre if turno_persona else "?"

    if en_turno:
        frase = frase_random("exito", nombre=persona.nombre, apodo=apodo)
        puntos = PUNTOS_EN_TURNO
        persona.racha_actual += 1
        persona.racha_max = max(persona.racha_max, persona.racha_actual)
        ciclo.indice_actual += 1
        if ciclo.indice_actual >= len(orden):
            await crear_ciclo(db)
    else:
        frase = frase_random(
            "rescate",
            nombre=persona.nombre,
            apodo=apodo,
            turno_actual=turno_nombre,
        )
        puntos = PUNTOS_RESCATE
        persona.racha_actual = 0

    persona.puntos += puntos

    cambio = Cambio(
        persona_id=persona.id,
        en_turno=en_turno,
        foto_url=foto_url,
        frase=frase,
        puntos=puntos,
    )
    db.add(cambio)

    stats = await contar_stats(db, persona.id)
    stats["total"] += 1
    if not en_turno:
        stats["rescates"] += 1
    else:
        stats["en_turno"] += 1

    logros = await evaluar_logros(db, persona, en_turno, stats)
    await db.commit()
    await db.refresh(cambio)

    frase_ciclo = None
    if en_turno and ciclo.indice_actual >= len(orden):
        frase_ciclo = frase_random("ciclo", n=ciclo.numero_ciclo + 1)

    return cambio, logros, frase_ciclo


async def get_wall_of_shame(db: AsyncSession) -> list[dict]:
    from app.services.bidon import get_estado_bidon

    turno = await persona_en_turno(db)
    if not turno or turno.shame_disabled:
        return []

    estado_bidon = await get_estado_bidon(db)
    if estado_bidon.nivel > 0:
        return []

    horas = int((datetime.utcnow() - estado_bidon.updated_at).total_seconds() / 3600)

    if horas < settings.shame_min_horas:
        return []

    stats = await contar_stats(db, turno.id)
    apodo = calcular_apodo(turno, stats["total"], stats["rescates"], 0)

    if horas >= settings.turno_timeout_horas:
        frase = frase_diesel(nombre=turno.nombre, apodo=apodo, horas=horas)
    else:
        frase = frase_random("shame", nombre=turno.nombre, apodo=apodo, horas=horas)

    return [
        {
            "persona": turno,
            "horas": horas,
            "frase": frase,
        }
    ]


async def get_ranking(db: AsyncSession) -> list[Persona]:
    result = await db.execute(
        select(Persona)
        .where(Persona.activo.is_(True))
        .order_by(Persona.puntos.desc(), Persona.racha_max.desc())
    )
    return list(result.scalars().all())
