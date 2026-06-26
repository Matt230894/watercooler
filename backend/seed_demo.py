"""Reset DB and load demo users Alex + Jordan."""
import asyncio
from pathlib import Path

import bcrypt
from sqlalchemy import select

from app.database import async_session, engine, init_db
from app.models import Persona
from app.seed import ensure_admin_seed
from app.services.rotacion import crear_ciclo

DEMO = [
    ("Alex", "The Reliable", "1234"),
    ("Jordan", "Rescue Pro", "2345"),
]


def hash_pin(pin: str) -> str:
    return bcrypt.hashpw(pin.encode(), bcrypt.gensalt()).decode()


async def reset_db() -> None:
    await engine.dispose()

    db_path = Path("watercooler.db")
    if db_path.exists():
        db_path.unlink()
        print("Previous DB removed.")

    await init_db()
    await ensure_admin_seed()

    async with async_session() as db:
        for nombre, apodo, pin in DEMO:
            db.add(
                Persona(
                    nombre=nombre,
                    apodo=apodo,
                    pin_hash=hash_pin(pin),
                    activo=True,
                )
            )
        await db.commit()
        await crear_ciclo(db)

    print("Demo seed OK:")
    print("  Admin: admin / see ADMIN_PASSWORD in .env")
    print("  Alex   PIN: 1234")
    print("  Jordan PIN: 2345")


if __name__ == "__main__":
    asyncio.run(reset_db())
