import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class Persona(Base):
    __tablename__ = "personas"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)
    apodo: Mapped[str] = mapped_column(String(100), nullable=True)
    pin_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    avatar_url: Mapped[str] = mapped_column(String(500), nullable=True)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    shame_disabled: Mapped[bool] = mapped_column(Boolean, default=False)
    puntos: Mapped[int] = mapped_column(Integer, default=0)
    racha_actual: Mapped[int] = mapped_column(Integer, default=0)
    racha_max: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    cambios: Mapped[list["Cambio"]] = relationship(back_populates="persona")
    logros: Mapped[list["Logro"]] = relationship(back_populates="persona")


class Usuario(Base):
    """Cuentas con RBAC para panel admin."""

    __tablename__ = "usuarios"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    rol: Mapped[str] = mapped_column(String(20), default="admin")
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Ciclo(Base):
    __tablename__ = "ciclos"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    orden: Mapped[str] = mapped_column(Text, nullable=False)
    indice_actual: Mapped[int] = mapped_column(Integer, default=0)
    numero_ciclo: Mapped[int] = mapped_column(Integer, default=1)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Cambio(Base):
    __tablename__ = "cambios"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    persona_id: Mapped[str] = mapped_column(String(36), ForeignKey("personas.id"))
    en_turno: Mapped[bool] = mapped_column(Boolean, default=False)
    foto_url: Mapped[str] = mapped_column(String(500), nullable=False)
    frase: Mapped[str] = mapped_column(Text, nullable=False)
    puntos: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    persona: Mapped["Persona"] = relationship(back_populates="cambios")


class Logro(Base):
    __tablename__ = "logros"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    persona_id: Mapped[str] = mapped_column(String(36), ForeignKey("personas.id"))
    tipo: Mapped[str] = mapped_column(String(50), nullable=False)
    frase: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    persona: Mapped["Persona"] = relationship(back_populates="logros")


class Denuncia(Base):
    __tablename__ = "denuncias"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    turno_persona_id: Mapped[str] = mapped_column(String(36), ForeignKey("personas.id"))
    reportante: Mapped[str] = mapped_column(String(100), nullable=True)
    mensaje: Mapped[str] = mapped_column(Text, nullable=True)
    frase: Mapped[str] = mapped_column(Text, nullable=False)
    notif_enviada: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    turno_persona: Mapped["Persona"] = relationship(foreign_keys=[turno_persona_id])


class EstadoBidon(Base):
    """Singleton: nivel de agua del bidón (0–100)."""

    __tablename__ = "estado_bidon"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    nivel: Mapped[int] = mapped_column(Integer, default=100)
    updated_by_persona_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("personas.id"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )
