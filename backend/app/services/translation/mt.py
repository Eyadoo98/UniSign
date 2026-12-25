"""Spoken-to-spoken machine translation, used only when the input language differs from the
language a sign lexicon is indexed by (e.g. Spanish text into ASL, indexed by English).
"""

from typing import Protocol

import httpx

from app.core.config import Settings
from app.services.spoken_languages import spoken_language_name


class MachineTranslationUnavailable(RuntimeError):
    pass


class MachineTranslator(Protocol):
    name: str

    def translate(self, text: str, source: str, target: str) -> str: ...


class DisabledTranslator:
    name = "none"

    def translate(self, text: str, source: str, target: str) -> str:
        raise MachineTranslationUnavailable(
            "No machine translation provider is configured (set MT_PROVIDER and its API key)."
        )


class OpenAITranslator:
    name = "openai"

    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._model = model

    def translate(self, text: str, source: str, target: str) -> str:
        prompt = (
            f"Translate the following {spoken_language_name(source)} text into "
            f"{spoken_language_name(target)}. Reply with the translation only.\n\n{text}"
        )
        try:
            response = httpx.post(
                f"{self._base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self._api_key}"},
                json={
                    "model": self._model,
                    "temperature": 0,
                    "messages": [{"role": "user", "content": prompt}],
                },
                timeout=30,
            )
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"].strip()
        except (httpx.HTTPError, KeyError, IndexError) as exc:
            raise MachineTranslationUnavailable(f"Machine translation failed: {exc}") from exc


def get_translator(settings: Settings) -> MachineTranslator:
    if settings.mt_provider == "openai" and settings.openai_api_key:
        return OpenAITranslator(settings.openai_api_key, settings.openai_base_url, settings.mt_model)
    return DisabledTranslator()
