"""Text -> sign sequence translation pipeline.

Steps: normalize -> detect source language -> (optional) machine-translate into the
lexicon's gloss language -> split sentences -> apply the sign language's grammar profile
-> match dictionary signs -> fingerspell or flag unmatched words -> attach animation data.

Every segment carries an explicit status. The overall result is only "verified" when a
human has approved the whole sequence (translation memory), or when every sign is
verified and the grammar profile itself has been reviewed.
"""

from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models import Sign, SignLanguage, TranslationRecord
from app.models.sign import VerificationStatus
from app.services.spoken_languages import SPOKEN_LANGUAGE_CODES, spoken_language_name
from app.services.translation.detect import detect_language
from app.services.translation.grammar import GrammarProfile, Unit, get_profile
from app.services.translation.lexicon import Lexicon
from app.services.translation.mt import MachineTranslationUnavailable, get_translator
from app.services.translation.text import memory_key, normalize_text, split_sentences

MAX_INPUT_CHARS = 2000


class TranslationInputError(ValueError):
    pass


@dataclass
class TranslationOutcome:
    payload: dict
    status: str
    gloss: str
    normalized_text: str
    source_language: str


@dataclass
class _Context:
    include_unverified: bool
    warnings: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    unverified_count: int = 0
    fingerspelled_count: int = 0
    unsupported_words: list[str] = field(default_factory=list)
    pending_words: list[str] = field(default_factory=list)


def sign_playback(sign: Sign) -> dict:
    return {
        "id": sign.id,
        "gloss": sign.gloss,
        "meaning": sign.meaning,
        "category": sign.category,
        "verification_status": sign.verification_status,
        "facial_expression": sign.facial_expression,
        "animation": sign.animation,
        "asset_url": sign.animation_asset.url if sign.animation_asset else None,
    }


def _is_verified(sign: Sign) -> bool:
    return sign.verification_status == VerificationStatus.VERIFIED


class TranslationPipeline:
    def __init__(self, db: Session, settings: Settings) -> None:
        self.db = db
        self.settings = settings
        self._sentences: list[dict] = []

    def run(
        self,
        text: str,
        source_language: str,
        sign_language_code: str,
        verified_only: bool = False,
    ) -> TranslationOutcome:
        normalized = normalize_text(text)
        if not normalized:
            raise TranslationInputError("Text is empty.")
        if len(normalized) > MAX_INPUT_CHARS:
            raise TranslationInputError(f"Text is longer than {MAX_INPUT_CHARS} characters.")

        language = self.db.scalar(select(SignLanguage).where(SignLanguage.code == sign_language_code))
        if language is None:
            raise TranslationInputError(f"Unknown sign language '{sign_language_code}'.")

        ctx = _Context(include_unverified=self.settings.allow_unverified_signs and not verified_only)
        profile = get_profile(language.grammar_profile)
        detection = self._resolve_source_language(normalized, source_language, ctx)

        lexicon = Lexicon(self.db, language)
        base = {
            "input_text": text,
            "normalized_text": normalized,
            "source_language": detection["language"],
            "language_detection": detection,
            "sign_language": {
                "code": language.code,
                "name": language.name,
                "status": language.status,
                "lexicon_size": lexicon.size,
            },
            "grammar_profile": {
                "id": profile.id,
                "name": profile.name,
                "reviewed": profile.reviewed,
                "description": profile.description,
            },
            "include_unverified": ctx.include_unverified,
            "machine_translation": None,
            "used_translation_memory": False,
        }

        if lexicon.size == 0:
            message = (
                f"{language.name} has no signs in the dictionary yet, so nothing can be "
                "translated. Signs must be added and reviewed by qualified signers first."
            )
            return self._finish(base, [], "unsupported", [message], [], normalized, detection)

        memory = self._from_memory(normalized, language, lexicon, ctx)
        if memory is not None:
            segments, status = memory
            base["used_translation_memory"] = True
            ctx.notes.append("This sentence matches a translation approved by a reviewer.")
            return self._finish(base, segments, status, ctx.warnings, ctx.notes, normalized, detection)

        working_text = normalized
        if detection["language"] != language.gloss_language:
            try:
                translator = get_translator(self.settings)
                working_text = translator.translate(
                    normalized, detection["language"], language.gloss_language
                )
                base["machine_translation"] = {
                    "provider": translator.name,
                    "target_language": language.gloss_language,
                    "text": working_text,
                }
                ctx.warnings.append(
                    f"The input was machine-translated from {spoken_language_name(detection['language'])} "
                    f"to {spoken_language_name(language.gloss_language)} before sign lookup; meaning may have shifted."
                )
            except MachineTranslationUnavailable as exc:
                message = (
                    f"The {language.name} dictionary is indexed by "
                    f"{spoken_language_name(language.gloss_language)} words, but the input is "
                    f"{spoken_language_name(detection['language'])}. {exc}"
                )
                return self._finish(base, [], "unsupported", [message], [], normalized, detection)

        segments = self._translate_text(working_text, language, profile, lexicon, ctx)
        status = self._overall_status(segments, profile, base, ctx)
        self._summarize(ctx, profile, language)
        return self._finish(base, segments, status, ctx.warnings, ctx.notes, normalized, detection)

    def _resolve_source_language(self, text: str, requested: str, ctx: _Context) -> dict:
        if requested and requested != "auto":
            if requested not in SPOKEN_LANGUAGE_CODES:
                raise TranslationInputError(f"Unsupported source language '{requested}'.")
            return {"language": requested, "confidence": 1.0, "detected": False, "assumed": False}
        detection = detect_language(text)
        if detection.assumed:
            ctx.warnings.append(
                f"Could not reliably detect the input language; assumed "
                f"{spoken_language_name(detection.language)}. Select the language explicitly if this is wrong."
            )
        return {
            "language": detection.language,
            "confidence": detection.confidence,
            "detected": True,
            "assumed": detection.assumed,
        }

    def _from_memory(
        self, normalized: str, language: SignLanguage, lexicon: Lexicon, ctx: _Context
    ) -> tuple[list[dict], str] | None:
        record = self.db.scalar(
            select(TranslationRecord)
            .where(
                TranslationRecord.normalized_text == memory_key(normalized),
                TranslationRecord.sign_language_id == language.id,
                TranslationRecord.review_status == "approved",
                TranslationRecord.corrected_sign_ids.is_not(None),
            )
            .order_by(TranslationRecord.reviewed_at.desc())
        )
        if record is None:
            return None
        signs = [lexicon.by_id.get(sign_id) for sign_id in record.corrected_sign_ids or []]
        if not signs or any(s is None for s in signs):
            return None  # a referenced sign was rejected or removed; fall back to rules
        if not ctx.include_unverified and not all(_is_verified(s) for s in signs):
            return None
        segments = [
            self._sign_segment(i, s.meaning, s, 0, {}, ctx) for i, s in enumerate(signs)
        ]
        status = "verified" if all(_is_verified(s) for s in signs) else "partial"
        if status == "partial":
            ctx.warnings.append("The approved sequence uses signs that are not verified yet.")
        return segments, status

    def _translate_text(
        self,
        text: str,
        language: SignLanguage,
        profile: GrammarProfile,
        lexicon: Lexicon,
        ctx: _Context,
    ) -> list[dict]:
        segments: list[dict] = []
        sentence_markers: list[dict] = []
        for s_index, sentence in enumerate(split_sentences(text, language.gloss_language)):
            sentence_type = profile.sentence_type(sentence)
            words = profile.preprocess(sentence.words, sentence)
            units = [Unit(words=w, sentence_index=s_index, sign=sign) for w, sign in lexicon.segment(words)]
            profile.assign_roles(units)
            units = profile.reorder(units, sentence_type)
            sentence_nm = profile.sentence_nonmanual(sentence_type)
            sentence_markers.append({"index": s_index, "type": sentence_type.value, "nonmanual": sentence_nm})

            for unit in units:
                nonmanual = {**sentence_nm, **unit.nonmanual}
                segments.append(self._unit_segment(len(segments), unit, lexicon, nonmanual, ctx))
        self._sentences = sentence_markers
        return segments

    def _sign_segment(
        self, index: int, source: str, sign: Sign, sentence_index: int, nonmanual: dict, ctx: _Context
    ) -> dict:
        verified = _is_verified(sign)
        if not verified:
            ctx.unverified_count += 1
        return {
            "index": index,
            "kind": "sign",
            "source_text": source,
            "gloss": sign.gloss,
            "status": "verified" if verified else "unverified",
            "sign": sign_playback(sign),
            "letters": None,
            "nonmanual": nonmanual,
            "sentence_index": sentence_index,
            "reason": None,
        }

    def _unit_segment(
        self, index: int, unit: Unit, lexicon: Lexicon, nonmanual: dict, ctx: _Context
    ) -> dict:
        sign = unit.sign
        if sign is not None and (ctx.include_unverified or _is_verified(sign)):
            return self._sign_segment(index, unit.text, sign, unit.sentence_index, nonmanual, ctx)

        base = {
            "index": index,
            "source_text": unit.text,
            "sign": None,
            "letters": None,
            "nonmanual": nonmanual,
            "sentence_index": unit.sentence_index,
        }
        if sign is not None:
            ctx.pending_words.append(unit.text)
            return {**base, "kind": "unsupported", "gloss": sign.gloss, "status": "unsupported",
                    "reason": "A sign exists but has not been verified yet (verified-only mode)."}

        letters = lexicon.fingerspell(unit.text.replace(" ", ""))
        if letters and (ctx.include_unverified or all(_is_verified(s) for s in letters)):
            ctx.fingerspelled_count += 1
            return {
                **base,
                "kind": "fingerspelling",
                "gloss": "fs-" + unit.text.upper(),
                "status": "fingerspelled",
                "letters": [sign_playback(s) for s in letters],
                "reason": "No dictionary sign; spelled with the manual alphabet.",
            }

        ctx.unsupported_words.append(unit.text)
        return {**base, "kind": "unsupported", "gloss": unit.text.upper(), "status": "unsupported",
                "reason": "No sign for this word in the dictionary."}

    def _overall_status(
        self, segments: list[dict], profile: GrammarProfile, base: dict, ctx: _Context
    ) -> str:
        playable = [s for s in segments if s["kind"] != "unsupported"]
        if not playable:
            return "unsupported"
        fully_verified = (
            len(playable) == len(segments)
            and all(s["status"] == "verified" for s in segments)
            and profile.reviewed
            and base["machine_translation"] is None
            and not base["language_detection"]["assumed"]
        )
        return "verified" if fully_verified else "partial"

    def _summarize(self, ctx: _Context, profile: GrammarProfile, language: SignLanguage) -> None:
        if ctx.unverified_count:
            ctx.warnings.append(
                f"{ctx.unverified_count} sign(s) are unverified drafts that have not been reviewed "
                "by a qualified signer. Do not rely on them for important communication."
            )
        if ctx.fingerspelled_count:
            ctx.warnings.append(
                f"{ctx.fingerspelled_count} word(s) have no dictionary sign and were fingerspelled."
            )
        if ctx.unsupported_words:
            ctx.warnings.append(
                "No sign available for: " + ", ".join(dict.fromkeys(ctx.unsupported_words)) + "."
            )
        if ctx.pending_words:
            ctx.warnings.append(
                "Skipped signs awaiting review: " + ", ".join(dict.fromkeys(ctx.pending_words)) + "."
            )
        if not profile.reviewed:
            ctx.notes.append(f"Grammar: {profile.description}")

    def _finish(
        self,
        base: dict,
        segments: list[dict],
        status: str,
        warnings: list[str],
        notes: list[str],
        normalized: str,
        detection: dict,
    ) -> TranslationOutcome:
        gloss = " ".join(s["gloss"] for s in segments if s["kind"] != "unsupported")
        payload = {
            **base,
            "status": status,
            "gloss": gloss,
            "segments": segments,
            "sentences": self._sentences,
            "warnings": warnings,
            "notes": notes,
        }
        return TranslationOutcome(
            payload=payload,
            status=status,
            gloss=gloss,
            normalized_text=memory_key(normalized),
            source_language=detection["language"],
        )
