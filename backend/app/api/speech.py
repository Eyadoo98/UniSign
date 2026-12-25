from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.api.deps import AppSettings
from app.schemas import TranscriptOut
from app.services.speech import SpeechRecognitionError, SpeechUnavailable, get_speech_provider
from app.services.spoken_languages import SPOKEN_LANGUAGE_CODES

router = APIRouter(prefix="/speech", tags=["speech"])

_ALLOWED_PREFIXES = ("audio/", "video/webm", "video/mp4", "application/octet-stream")


@router.post("/transcribe", response_model=TranscriptOut)
async def transcribe(
    settings: AppSettings,
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
) -> TranscriptOut:
    if language in ("", "auto"):
        language = None
    if language and language not in SPOKEN_LANGUAGE_CODES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Unsupported language '{language}'")
    content_type = file.content_type or "application/octet-stream"
    if not content_type.startswith(_ALLOWED_PREFIXES):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, f"Unsupported file type {content_type}")

    max_bytes = settings.max_audio_mb * 1024 * 1024
    audio = await file.read(max_bytes + 1)
    if len(audio) > max_bytes:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"Audio exceeds {settings.max_audio_mb} MB")
    if not audio:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Audio file is empty")

    provider = get_speech_provider(settings)
    try:
        transcript = await run_in_threadpool(
            provider.transcribe, audio, file.filename or "audio.webm", language
        )
    except SpeechUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc
    except SpeechRecognitionError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc

    if not transcript.text:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "No speech was recognized in the audio")
    return TranscriptOut(**transcript.__dict__)
