import bcrypt
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import RequireAdmin, RequireSuperAdmin, crear_token, crear_token_persona, get_usuario_actual
from app.database import get_db
from app.models import Persona, Usuario
from app.schemas import (
    LoginRequest,
    LoginResponse,
    PersonaLoginRequest,
    PersonaLoginResponse,
    PersonaOut,
    PersonaRegistro,
    UsuarioCreate,
    UsuarioOut,
)
from app.seed import hash_password
from app.services.frases import frase_random

router = APIRouter(prefix="/api/auth", tags=["auth"])


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode(), password_hash.encode())


def verify_pin(pin: str, pin_hash: str) -> bool:
    return bcrypt.checkpw(pin.encode(), pin_hash.encode())


def _persona_out_simple(persona: Persona) -> PersonaOut:
    return PersonaOut(
        id=persona.id,
        nombre=persona.nombre,
        apodo=persona.apodo,
        avatar_url=persona.avatar_url,
        activo=persona.activo,
        shame_disabled=persona.shame_disabled,
        puntos=persona.puntos,
        racha_actual=persona.racha_actual,
        racha_max=persona.racha_max,
        apodo_auto=persona.apodo,
    )


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)) -> LoginResponse:
    result = await db.execute(
        select(Usuario).where(Usuario.username == body.username, Usuario.activo.is_(True))
    )
    usuario = result.scalar_one_or_none()
    if not usuario or not verify_password(body.password, usuario.password_hash):
        raise HTTPException(401, "Usuario o contraseña incorrectos")
    token = crear_token(usuario)
    return LoginResponse(access_token=token, rol=usuario.rol, username=usuario.username)


@router.post("/persona/login", response_model=PersonaLoginResponse)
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
        persona=_persona_out_simple(persona),
    )


@router.post("/persona/registro", response_model=PersonaLoginResponse)
async def registro_persona(
    body: PersonaRegistro,
    db: AsyncSession = Depends(get_db),
) -> PersonaLoginResponse:
    from app.config import settings
    from app.services.rotacion import ensure_ciclo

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
        pin_hash=hash_password(body.pin),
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
        persona=_persona_out_simple(persona),
    )


@router.get("/me", response_model=UsuarioOut)
async def me(usuario: Usuario = Depends(get_usuario_actual)) -> Usuario:
    return usuario


@router.get("/usuarios", response_model=list[UsuarioOut])
async def listar_usuarios(
    _admin: RequireSuperAdmin,
    db: AsyncSession = Depends(get_db),
) -> list[Usuario]:
    result = await db.execute(select(Usuario).order_by(Usuario.username))
    return list(result.scalars().all())


@router.post("/usuarios", response_model=UsuarioOut)
async def crear_usuario(
    body: UsuarioCreate,
    _admin: RequireSuperAdmin,
    db: AsyncSession = Depends(get_db),
) -> Usuario:
    existe = await db.execute(select(Usuario).where(Usuario.username == body.username))
    if existe.scalar_one_or_none():
        raise HTTPException(400, "El usuario ya existe")
    usuario = Usuario(
        username=body.username,
        password_hash=hash_password(body.password),
        rol=body.rol,
        activo=True,
    )
    db.add(usuario)
    await db.commit()
    await db.refresh(usuario)
    return usuario


@router.delete("/usuarios/{usuario_id}")
async def borrar_usuario(
    usuario_id: str,
    admin: RequireSuperAdmin,
    db: AsyncSession = Depends(get_db),
) -> dict:
    if usuario_id == admin.id:
        raise HTTPException(400, "No podés borrarte a vos mismo")
    usuario = await db.get(Usuario, usuario_id)
    if not usuario:
        raise HTTPException(404, "Usuario no encontrado")
    username = usuario.username
    await db.delete(usuario)
    await db.commit()
    return {"ok": True, "mensaje": f"Usuario {username} borrado."}
