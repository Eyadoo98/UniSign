from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Sign, SignLanguage
from app.models.sign import VerificationStatus
from app.services.translation.text import lemma_candidates

FINGERSPELLING_CATEGORY = "fingerspelling"
_MAX_NGRAM = 4


def _key(phrase: str) -> str:
    return " ".join(phrase.casefold().replace("-", " ").split())


class Lexicon:
    """In-memory index of a sign language's dictionary for one translation request.

    Rejected signs are never indexed. When two signs share a meaning, a verified sign
    wins over an unverified one.
    """

    def __init__(self, db: Session, language: SignLanguage) -> None:
        self.language = language
        signs = db.scalars(
            select(Sign).where(
                Sign.sign_language_id == language.id,
                Sign.verification_status != VerificationStatus.REJECTED,
            )
        ).all()
        self.by_phrase: dict[str, Sign] = {}
        self.letters: dict[str, Sign] = {}
        self.by_id: dict[int, Sign] = {s.id: s for s in signs}
        self.by_gloss: dict[str, Sign] = {s.gloss.upper(): s for s in signs}

        for sign in signs:
            if sign.category == FINGERSPELLING_CATEGORY:
                self.letters[sign.meaning.casefold()] = sign
                continue
            for phrase in [sign.meaning, *(sign.alternative_meanings or [])]:
                key = _key(phrase)
                if key and self._prefer(sign, self.by_phrase.get(key)):
                    self.by_phrase[key] = sign

    @staticmethod
    def _prefer(candidate: Sign, existing: Sign | None) -> bool:
        if existing is None:
            return True
        return (
            candidate.verification_status == VerificationStatus.VERIFIED
            and existing.verification_status != VerificationStatus.VERIFIED
        )

    @property
    def size(self) -> int:
        return len(self.by_id)

    def lookup(self, words: list[str]) -> Sign | None:
        key = _key(" ".join(words))
        if sign := self.by_phrase.get(key):
            return sign
        if len(words) == 1:
            for candidate in lemma_candidates(words[0], self.language.gloss_language):
                if sign := self.by_phrase.get(candidate):
                    return sign
        return None

    def segment(self, words: list[str]) -> list[tuple[list[str], Sign | None]]:
        """Greedy longest-match segmentation of words into dictionary entries."""
        result: list[tuple[list[str], Sign | None]] = []
        i = 0
        while i < len(words):
            for n in range(min(_MAX_NGRAM, len(words) - i), 0, -1):
                sign = self.lookup(words[i : i + n])
                if sign is not None:
                    result.append((words[i : i + n], sign))
                    i += n
                    break
            else:
                result.append(([words[i]], None))
                i += 1
        return result

    def fingerspell(self, word: str) -> list[Sign] | None:
        if self.language.fingerspelling == "none" or not self.letters:
            return None
        letters = []
        for ch in word.casefold():
            sign = self.letters.get(ch)
            if sign is None:
                return None
            letters.append(sign)
        return letters
