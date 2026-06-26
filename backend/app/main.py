import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import init_db
from app.routes.api import router
from app.routes.auth import router as auth_router
from app.seed import ensure_admin_seed
from app.services.bidon import ensure_estado_bidon
from app.services.telegram_bot import telegram_poller


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    await ensure_admin_seed()
    from app.database import async_session

    async with async_session() as db:
        await ensure_estado_bidon(db)
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)

    bot_task: asyncio.Task | None = None
    if settings.telegram_bot_token and settings.telegram_polling:
        bot_task = asyncio.create_task(telegram_poller())

    yield

    if bot_task:
        bot_task.cancel()
        try:
            await bot_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.app_name,
    description=settings.app_tagline,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(router)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "app": settings.app_name.lower().replace(" ", "-")}
