from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite+aiosqlite:///./watercooler.db"
    admin_password: str = "changeme-admin"
    upload_dir: str = "uploads"
    turno_timeout_horas: int = 48
    shame_min_horas: int = 2
    secret_key: str = "cambiar-en-produccion"
    app_name: str = "WaterCooler"
    app_tagline: str = "Office water cooler rotation"
    telegram_bot_token: str = ""
    telegram_chat_id: str = ""
    telegram_polling: bool = True
    webhook_url: str = ""
    denuncia_cooldown_min: int = 30
    cambio_cooldown_horas: int = 24
    allow_public_registro: bool = True
    app_base_url: str = "http://localhost:5173"

    class Config:
        env_file = ".env"


settings = Settings()
