from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    rol: str
    username: str


class UsuarioOut(BaseModel):
    id: str
    username: str
    rol: str
    activo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UsuarioCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6)
    rol: str = Field(default="admin", pattern=r"^(admin|superadmin)$")


class PersonaRegistro(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apodo: str | None = None
    pin: str = Field(min_length=4, max_length=6, pattern=r"^\d+$")


class PersonaLoginRequest(BaseModel):
    persona_id: str
    pin: str = Field(min_length=4, max_length=6, pattern=r"^\d+$")


class PersonaLoginNombreRequest(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    pin: str = Field(min_length=4, max_length=6, pattern=r"^\d+$")


class PersonaLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    rol: str = "persona"
    persona: PersonaOut


class PersonaCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apodo: str | None = None
    pin: str = Field(min_length=4, max_length=6, pattern=r"^\d+$")
    activo: bool = True


class PersonaUpdate(BaseModel):
    nombre: str | None = None
    apodo: str | None = None
    pin: str | None = Field(default=None, min_length=4, max_length=6, pattern=r"^\d+$")
    activo: bool | None = None
    shame_disabled: bool | None = None


class PerfilUpdate(BaseModel):
    apodo: str | None = Field(default=None, max_length=100)


class PersonaOut(BaseModel):
    id: str
    nombre: str
    apodo: str | None
    avatar_url: str | None
    activo: bool
    shame_disabled: bool
    puntos: int
    racha_actual: int
    racha_max: int
    apodo_auto: str | None = None

    model_config = {"from_attributes": True}


class CambioOut(BaseModel):
    id: str
    persona_id: str
    persona_nombre: str
    en_turno: bool
    foto_url: str
    frase: str
    puntos: int
    created_at: datetime

    model_config = {"from_attributes": True}


class LogroOut(BaseModel):
    id: str
    persona_id: str
    tipo: str
    frase: str
    created_at: datetime

    model_config = {"from_attributes": True}


class RegistrarCambioRequest(BaseModel):
    persona_id: str
    pin: str = Field(min_length=4, max_length=6)


class DashboardOut(BaseModel):
    banner: str
    turno: PersonaOut | None
    ultimo_cambio: CambioOut | None
    shame: list[dict]
    ranking_top3: list[PersonaOut]
    denuncias_recientes: list["DenunciaOut"] = []
    bidon_nivel: int = 100
    bidon_actualizado_por: str | None = None
    puede_cambiar: bool = True
    cooldown_activo: bool = False
    cooldown_hasta: datetime | None = None
    segundos_restantes: int = 0
    override_por_nivel: bool = False


class BidonNivelUpdate(BaseModel):
    nivel: int = Field(ge=0, le=100)
    persona_id: str | None = None


class PerfilOut(BaseModel):
    persona: PersonaOut
    total_cambios: int
    cambios_en_turno: int
    rescates: int
    logros: list[LogroOut]


class DenunciaCreate(BaseModel):
    reportante: str | None = Field(default=None, max_length=100)
    mensaje: str | None = Field(default=None, max_length=500)


class DenunciaOut(BaseModel):
    id: str
    turno_persona_id: str
    turno_nombre: str
    turno_apodo: str | None
    reportante: str | None
    mensaje: str | None
    frase: str
    notif_enviada: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class QrInfoOut(BaseModel):
    base_url: str
    url_acceso: str
    url_denuncia: str
    telegram_configurado: bool
    webhook_configurado: bool


class FrasesUpdate(BaseModel):
    frases: dict
