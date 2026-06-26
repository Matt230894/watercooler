from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import Persona, Usuario

ALGORITHM = "HS256"
TOKEN_HOURS = 12

security = HTTPBearer(auto_error=False)


def crear_token(usuario: Usuario) -> str:
    payload = {
        "sub": usuario.id,
        "username": usuario.username,
        "rol": usuario.rol,
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_HOURS),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def crear_token_persona(persona_id: str, nombre: str) -> str:
    payload = {
        "sub": persona_id,
        "nombre": nombre,
        "rol": "persona",
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_HOURS * 7),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decodificar_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
    except jwt.PyJWTError as e:
        raise HTTPException(401, "Sesión inválida o expirada") from e


async def get_usuario_actual(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
    db: AsyncSession = Depends(get_db),
) -> Usuario:
    if not creds:
        raise HTTPException(401, "No autenticado")
    payload = decodificar_token(creds.credentials)
    usuario = await db.get(Usuario, payload.get("sub"))
    if not usuario or not usuario.activo:
        raise HTTPException(401, "Usuario inactivo")
    return usuario


def require_roles(*roles: str):
    async def _check(usuario: Usuario = Depends(get_usuario_actual)) -> Usuario:
        if usuario.rol not in roles:
            raise HTTPException(403, "Sin permisos para esta acción")
        return usuario

    return _check


RequireAdmin = Annotated[Usuario, Depends(require_roles("admin", "superadmin"))]
RequireSuperAdmin = Annotated[Usuario, Depends(require_roles("superadmin"))]


async def get_persona_actual(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
    db: AsyncSession = Depends(get_db),
) -> Persona:
    if not creds:
        raise HTTPException(401, "No autenticado")
    payload = decodificar_token(creds.credentials)
    if payload.get("rol") != "persona":
        raise HTTPException(403, "Sesión de persona requerida")
    persona = await db.get(Persona, payload.get("sub"))
    if not persona or not persona.activo:
        raise HTTPException(401, "Persona inactiva")
    return persona


RequirePersona = Annotated[Persona, Depends(get_persona_actual)]
