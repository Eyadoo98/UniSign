import re
import unicodedata
from dataclasses import dataclass

_WORD_RE = re.compile(r"[^\W_]+(?:['’][^\W_]+)*", re.UNICODE)
_SENTENCE_RE = re.compile(r"[^.!?؟。！？]+[.!?؟。！？]*", re.UNICODE)
_QUESTION_MARKS = ("?", "؟", "？")
_ARABIC_PREFIXES = ("وال", "بال", "فال", "كال", "لل", "ال")

ENGLISH_CONTRACTIONS = {
    "don't": ["do", "not"],
    "doesn't": ["does", "not"],
    "didn't": ["did", "not"],
    "can't": ["can", "not"],
    "cannot": ["can", "not"],
    "won't": ["will", "not"],
    "isn't": ["is", "not"],
    "aren't": ["are", "not"],
    "wasn't": ["was", "not"],
    "weren't": ["were", "not"],
    "haven't": ["have", "not"],
    "hasn't": ["has", "not"],
    "i'm": ["i", "am"],
    "you're": ["you", "are"],
    "we're": ["we", "are"],
    "they're": ["they", "are"],
    "it's": ["it", "is"],
    "he's": ["he", "is"],
    "she's": ["she", "is"],
    "that's": ["that", "is"],
    "what's": ["what", "is"],
    "where's": ["where", "is"],
    "who's": ["who", "is"],
    "how's": ["how", "is"],
    "i'll": ["i", "will"],
    "you'll": ["you", "will"],
    "i've": ["i", "have"],
    "let's": ["let", "us"],
}


@dataclass
class Sentence:
    text: str
    words: list[str]
    is_question: bool
    is_exclamation: bool


def normalize_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).replace("’", "'")
    return re.sub(r"\s+", " ", text).strip()


def memory_key(text: str) -> str:
    """Canonical form used to look up reviewer-approved translations."""
    return " ".join(_WORD_RE.findall(normalize_text(text).casefold()))


def tokenize(text: str, language: str) -> list[str]:
    words = [w.casefold() for w in _WORD_RE.findall(text)]
    if language != "en":
        return words
    expanded: list[str] = []
    for word in words:
        expanded.extend(ENGLISH_CONTRACTIONS.get(word, [word]))
    return expanded


def split_sentences(text: str, language: str) -> list[Sentence]:
    sentences = []
    for chunk in _SENTENCE_RE.findall(text):
        chunk = chunk.strip()
        words = tokenize(chunk, language)
        if not words:
            continue
        sentences.append(
            Sentence(
                text=chunk,
                words=words,
                is_question=chunk.endswith(_QUESTION_MARKS),
                is_exclamation=chunk.endswith(("!", "！")),
            )
        )
    return sentences


def lemma_candidates(word: str, language: str) -> list[str]:
    """Conservative inflection stripping used only when an exact dictionary match fails."""
    candidates: list[str] = []
    if language == "en":
        if word.endswith("'s"):
            candidates.append(word[:-2])
        if word.endswith("ies") and len(word) > 4:
            candidates.append(word[:-3] + "y")
        if word.endswith("es") and len(word) > 3:
            candidates.append(word[:-2])
        if word.endswith("s") and not word.endswith("ss") and len(word) > 3:
            candidates.append(word[:-1])
        if word.endswith("ing") and len(word) > 5:
            stem = word[:-3]
            candidates += [stem, stem + "e"]
            if len(stem) > 2 and stem[-1] == stem[-2]:
                candidates.append(stem[:-1])
        if word.endswith("ed") and len(word) > 4:
            stem = word[:-2]
            candidates += [stem, word[:-1]]
            if len(stem) > 2 and stem[-1] == stem[-2]:
                candidates.append(stem[:-1])
    elif language == "ar":
        for prefix in _ARABIC_PREFIXES:
            if word.startswith(prefix) and len(word) - len(prefix) >= 2:
                candidates.append(word[len(prefix):])
                break
    return [c for c in dict.fromkeys(candidates) if c and c != word]
