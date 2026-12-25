"""Sign-language-specific grammar profiles.

Each sign language gets its own profile. Profiles never invent signs: they only decide
which source words are dropped, how matched units are ordered and which non-manual
markers (facial grammar, head movement) apply. `reviewed` stays False until a qualified
linguist for that language has signed off on the rules.
"""

from dataclasses import dataclass, field
from enum import StrEnum

from app.services.translation.text import Sentence


class SentenceType(StrEnum):
    STATEMENT = "statement"
    WH_QUESTION = "wh_question"
    YN_QUESTION = "yn_question"


@dataclass
class Unit:
    words: list[str]
    sentence_index: int
    sign: object | None = None  # app.models.Sign, kept loose to avoid ORM coupling here
    role: str | None = None  # "time" | "wh" | "negation"
    nonmanual: dict = field(default_factory=dict)

    @property
    def text(self) -> str:
        return " ".join(self.words)


class GrammarProfile:
    id = "generic"
    name = "Source word order (no grammar rules)"
    reviewed = False
    description = (
        "No grammar rules have been defined for this sign language yet. Matched signs are "
        "shown in the source sentence's word order, which is usually not grammatical signing."
    )

    def preprocess(self, words: list[str], sentence: Sentence) -> list[str]:
        return words

    def sentence_type(self, sentence: Sentence) -> SentenceType:
        return SentenceType.YN_QUESTION if sentence.is_question else SentenceType.STATEMENT

    def assign_roles(self, units: list[Unit]) -> None:
        return None

    def reorder(self, units: list[Unit], sentence_type: SentenceType) -> list[Unit]:
        return units

    def sentence_nonmanual(self, sentence_type: SentenceType) -> dict:
        return {}


class ASLProfile(GrammarProfile):
    id = "asl"
    name = "ASL rule-based grammar (approximation)"
    reviewed = False
    description = (
        "Rule-based approximation of common ASL patterns: articles and forms of 'to be' are "
        "omitted, time expressions are moved to the start of the clause, WH-words are moved to "
        "the end of WH-questions, WH-questions get furrowed brows, yes/no questions get raised "
        "brows and negation gets a head shake. Real ASL grammar (topicalization, classifiers, "
        "spatial agreement, role shift) is far richer than these rules."
    )

    DROP = frozenset({"a", "an", "the", "am", "is", "are", "was", "were", "be", "been", "being", "to"})
    AUXILIARIES = frozenset({"do", "does", "did"})
    TIME = frozenset(
        {
            "yesterday", "today", "tomorrow", "now", "later", "tonight", "soon", "before",
            "morning", "afternoon", "evening", "week", "month", "year", "recently",
        }
    )
    WH = frozenset({"what", "where", "when", "who", "why", "how", "which"})
    NEGATION = frozenset({"not", "no", "never", "none", "nothing"})

    def preprocess(self, words: list[str], sentence: Sentence) -> list[str]:
        kept = []
        for i, word in enumerate(words):
            if word in self.DROP:
                continue
            nxt = words[i + 1] if i + 1 < len(words) else ""
            if word in self.AUXILIARIES and (nxt == "not" or (i == 0 and sentence.is_question)):
                continue
            kept.append(word)
        return kept

    def sentence_type(self, sentence: Sentence) -> SentenceType:
        if sentence.is_question and any(w in self.WH for w in sentence.words):
            return SentenceType.WH_QUESTION
        if sentence.is_question:
            return SentenceType.YN_QUESTION
        return SentenceType.STATEMENT

    def assign_roles(self, units: list[Unit]) -> None:
        for unit in units:
            if len(unit.words) != 1:
                continue
            word = unit.words[0]
            if word in self.TIME:
                unit.role = "time"
            elif word in self.WH:
                unit.role = "wh"
            elif word in self.NEGATION:
                unit.role = "negation"
                unit.nonmanual = {"head": "shake"}

    def reorder(self, units: list[Unit], sentence_type: SentenceType) -> list[Unit]:
        time_units = [u for u in units if u.role == "time"]
        rest = [u for u in units if u.role != "time"]
        if sentence_type == SentenceType.WH_QUESTION:
            wh_units = [u for u in rest if u.role == "wh"]
            rest = [u for u in rest if u.role != "wh"] + wh_units
        return time_units + rest

    def sentence_nonmanual(self, sentence_type: SentenceType) -> dict:
        if sentence_type == SentenceType.WH_QUESTION:
            return {"facial": "furrowed_brows"}
        if sentence_type == SentenceType.YN_QUESTION:
            return {"facial": "raised_brows", "head": "tilt_forward"}
        return {}


_PROFILES: dict[str, GrammarProfile] = {p.id: p for p in (GrammarProfile(), ASLProfile())}


def get_profile(profile_id: str) -> GrammarProfile:
    return _PROFILES.get(profile_id, _PROFILES["generic"])


def list_profiles() -> list[GrammarProfile]:
    return list(_PROFILES.values())
