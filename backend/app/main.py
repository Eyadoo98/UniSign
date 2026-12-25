from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import admin, auth, languages, signs, speech, translate, users
from app.core.config import get_settings
from app.db.session import init_db
from app.services.speech import DisabledSpeechProvider, get_speech_provider
from app.services.translation.mt import DisabledTranslator, get_translator

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title=f"{settings.app_name} API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, users, languages, signs, translate, speech, admin):
    app.include_router(module.router, prefix=settings.api_prefix)

if settings.storage_backend == "local":
    media_dir = Path(settings.local_storage_dir)
    media_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=media_dir), name="media")


@app.get(f"{settings.api_prefix}/health", tags=["system"])
def health() -> dict:
    return {"status": "ok"}


@app.get(f"{settings.api_prefix}/capabilities", tags=["system"])
def capabilities() -> dict:
    """What this deployment can actually do, so the UI never implies missing features."""
    speech_provider = get_speech_provider(settings)
    translator = get_translator(settings)
    return {
        "speech_recognition": {
            "available": not isinstance(speech_provider, DisabledSpeechProvider),
            "provider": speech_provider.name,
        },
        "machine_translation": {
            "available": not isinstance(translator, DisabledTranslator),
            "provider": translator.name,
        },
        "allow_unverified_signs": settings.allow_unverified_signs,
        "storage_backend": settings.storage_backend,
    }
