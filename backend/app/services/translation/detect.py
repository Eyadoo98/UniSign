from dataclasses import dataclass

from langdetect import DetectorFactory, LangDetectException, detect_langs

from app.services.spoken_languages import SPOKEN_LANGUAGE_CODES

DetectorFactory.seed = 0

_LANGDETECT_ALIASES = {"zh-cn": "zh", "zh-tw": "zh"}


@dataclass
class Detection:
    language: str
    confidence: float
    assumed: bool = False  # True when detection was too uncertain and a fallback was used


def _arabic_ratio(text: str) -> float:
    letters = [ch for ch in text if ch.isalpha()]
    if not letters:
        return 0.0
    return sum(1 for ch in letters if "\u0600" <= ch <= "\u06ff" or "\u0750" <= ch <= "\u077f") / len(letters)


def detect_language(text: str) -> Detection:
    try:
        candidates = detect_langs(text)
    except LangDetectException:
        candidates = []

    for cand in candidates:
        code = _LANGDETECT_ALIASES.get(cand.lang, cand.lang)
        if code in SPOKEN_LANGUAGE_CODES and cand.prob >= 0.8:
            return Detection(code, round(cand.prob, 3))

    # Short inputs are unreliable for statistical detection. For Latin-script text we
    # fall back to English and flag the assumption so the UI can ask the user to confirm.
    top_prob = round(candidates[0].prob, 3) if candidates else 0.0
    if text.isascii():
        return Detection("en", top_prob, assumed=True)
    # Arabic script is shared by Arabic, Persian and Urdu, so this is only a fallback.
    if _arabic_ratio(text) > 0.6:
        return Detection("ar", top_prob, assumed=True)
    if candidates:
        code = _LANGDETECT_ALIASES.get(candidates[0].lang, candidates[0].lang)
        return Detection(code, round(candidates[0].prob, 3), assumed=True)
    return Detection("und", 0.0, assumed=True)
