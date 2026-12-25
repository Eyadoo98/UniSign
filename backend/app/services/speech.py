"""Speech recognition providers behind one interface.

- openai: hosted Whisper API (`OPENAI_API_KEY`, `WHISPER_MODEL`), or any OpenAI-compatible
  transcription endpoint via `OPENAI_BASE_URL`.
- local:  faster-whisper running on this server (`pip install faster-whisper`).
- none:   speech is disabled and the API says so instead of pretending.
"""

import tempfile
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import Settings


class SpeechUnavailable(RuntimeError):
    """The provider is not configured or its dependency is missing."""


class SpeechRecognitionError(RuntimeError):
    """The provider was reached but transcription failed."""


@dataclass
class Transcript:
    text: str
    language: str | None
    duration_seconds: float | None
    provider: str


class SpeechProvider(Protocol):
    name: str

    def transcribe(self, audio: bytes, filename: str, language: str | None) -> Transcript: ...


class DisabledSpeechProvider:
    name = "none"

    def transcribe(self, audio: bytes, filename: str, language: str | None) -> Transcript:
        raise SpeechUnavailable(
            "Speech recognition is not configured on this server. Set SPEECH_PROVIDER=openai "
            "with OPENAI_API_KEY, or SPEECH_PROVIDER=local with faster-whisper installed."
        )


# Whisper's verbose_json returns language names; map the ones we list to ISO codes.
_WHISPER_LANGUAGE_NAMES = {
    "english": "en", "arabic": "ar", "spanish": "es", "french": "fr", "german": "de",
    "portuguese": "pt", "italian": "it", "russian": "ru", "chinese": "zh", "japanese": "ja",
    "korean": "ko", "hindi": "hi", "urdu": "ur", "persian": "fa", "turkish": "tr",
    "indonesian": "id", "dutch": "nl", "polish": "pl", "swahili": "sw", "bengali": "bn",
}


def _normalize_language(value: str | None) -> str | None:
    if not value:
        return None
    value = value.lower()
    return _WHISPER_LANGUAGE_NAMES.get(value, value if len(value) <= 3 else None)


class OpenAIWhisperProvider:
    name = "openai"

    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self._api_key = api_key
        self._url = base_url.rstrip("/") + "/audio/transcriptions"
        self._model = model

    def transcribe(self, audio: bytes, filename: str, language: str | None) -> Transcript:
        data = {"model": self._model, "response_format": "verbose_json"}
        if language:
            data["language"] = language
        try:
            response = httpx.post(
                self._url,
                headers={"Authorization": f"Bearer {self._api_key}"},
                data=data,
                files={"file": (filename, audio)},
                timeout=120,
            )
        except httpx.HTTPError as exc:
            raise SpeechRecognitionError(f"Could not reach the speech service: {exc}") from exc
        if response.status_code >= 400:
            detail = response.text[:300]
            raise SpeechRecognitionError(f"Speech service error ({response.status_code}): {detail}")
        body = response.json()
        return Transcript(
            text=(body.get("text") or "").strip(),
            language=_normalize_language(body.get("language")) or language,
            duration_seconds=body.get("duration"),
            provider=self.name,
        )


class LocalWhisperProvider:
    name = "local"

    def __init__(self, model_size: str) -> None:
        self._model_size = model_size

    @staticmethod
    @lru_cache(maxsize=1)
    def _load(model_size: str):
        try:
            from faster_whisper import WhisperModel  # type: ignore[import-not-found]
        except ImportError as exc:
            raise SpeechUnavailable(
                "SPEECH_PROVIDER=local requires `pip install faster-whisper`."
            ) from exc
        return WhisperModel(model_size, device="auto", compute_type="int8")

    def transcribe(self, audio: bytes, filename: str, language: str | None) -> Transcript:
        model = self._load(self._model_size)
        suffix = Path(filename).suffix or ".webm"
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio)
            tmp_path = Path(tmp.name)
        try:
            segments, info = model.transcribe(str(tmp_path), language=language or None)
            text = " ".join(segment.text.strip() for segment in segments).strip()
        except Exception as exc:  # faster-whisper raises a variety of decoder errors
            raise SpeechRecognitionError(f"Local transcription failed: {exc}") from exc
        finally:
            tmp_path.unlink(missing_ok=True)
        return Transcript(
            text=text,
            language=info.language,
            duration_seconds=info.duration,
            provider=self.name,
        )


def get_speech_provider(settings: Settings) -> SpeechProvider:
    if settings.speech_provider == "openai":
        if not settings.openai_api_key:
            return DisabledSpeechProvider()
        return OpenAIWhisperProvider(
            settings.openai_api_key, settings.openai_base_url, settings.whisper_model
        )
    if settings.speech_provider == "local":
        return LocalWhisperProvider(settings.local_whisper_model)
    return DisabledSpeechProvider()
