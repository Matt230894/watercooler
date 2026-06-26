import bcrypt
from sqlalchemy import select

from app.config import settings
from app.database import async_session
from app.models import Usuario


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


async def ensure_admin_seed() -> None:
    async with async_session() as db:
        result = await db.execute(select(Usuario).limit(1))
        if result.scalar_one_or_none():
            return
        admin = Usuario(
            username="admin",
            password_hash=hash_password(settings.admin_password),
            rol="superadmin",
            activo=True,
        )
        db.add(admin)
        await db.commit()
