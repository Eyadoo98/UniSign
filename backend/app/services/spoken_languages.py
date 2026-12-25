"""Spoken/written languages accepted as translator input.

`speech` marks languages the supported speech providers (Whisper family) can transcribe.
"""

from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class SpokenLanguage:
    code: str
    name: str
    native_name: str
    rtl: bool = False
    speech: bool = True


SPOKEN_LANGUAGES: tuple[SpokenLanguage, ...] = (
    SpokenLanguage("en", "English", "English"),
    SpokenLanguage("ar", "Arabic", "العربية", rtl=True),
    SpokenLanguage("es", "Spanish", "Español"),
    SpokenLanguage("fr", "French", "Français"),
    SpokenLanguage("de", "German", "Deutsch"),
    SpokenLanguage("pt", "Portuguese", "Português"),
    SpokenLanguage("it", "Italian", "Italiano"),
    SpokenLanguage("ru", "Russian", "Русский"),
    SpokenLanguage("zh", "Chinese", "中文"),
    SpokenLanguage("ja", "Japanese", "日本語"),
    SpokenLanguage("ko", "Korean", "한국어"),
    SpokenLanguage("hi", "Hindi", "हिन्दी"),
    SpokenLanguage("ur", "Urdu", "اردو", rtl=True),
    SpokenLanguage("fa", "Persian", "فارسی", rtl=True),
    SpokenLanguage("tr", "Turkish", "Türkçe"),
    SpokenLanguage("id", "Indonesian", "Bahasa Indonesia"),
    SpokenLanguage("nl", "Dutch", "Nederlands"),
    SpokenLanguage("pl", "Polish", "Polski"),
    SpokenLanguage("sw", "Swahili", "Kiswahili"),
    SpokenLanguage("bn", "Bengali", "বাংলা"),
)

SPOKEN_LANGUAGE_CODES = frozenset(lang.code for lang in SPOKEN_LANGUAGES)


def spoken_language_name(code: str) -> str:
    return next((lang.name for lang in SPOKEN_LANGUAGES if lang.code == code), code)


def as_dicts() -> list[dict]:
    return [asdict(lang) for lang in SPOKEN_LANGUAGES]
