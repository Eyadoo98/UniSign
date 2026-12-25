from sqlalchemy import select

from app.core.config import get_settings
from app.models import Sign, SignLanguage, TranslationRecord
from app.services.translation.pipeline import TranslationPipeline
from app.services.translation.text import memory_key


def run(db, text, lang="ase", source="en", verified_only=False):
    return TranslationPipeline(db, get_settings()).run(text, source, lang, verified_only).payload


def glosses(result):
    return [s["gloss"] for s in result["segments"]]


def test_asl_wh_question_reorders_and_marks_brows(db):
    result = run(db, "Hello, what is your name?")
    assert glosses(result) == ["HELLO", "YOUR", "NAME", "WHAT"]
    assert all(s["nonmanual"].get("facial") == "furrowed_brows" for s in result["segments"])
    # Seed signs are drafts, so the result can never be presented as verified.
    assert result["status"] == "partial"
    assert all(s["status"] == "unverified" for s in result["segments"])
    assert any("unverified" in w for w in result["warnings"])


def test_time_words_move_to_front_and_multiword_match(db):
    result = run(db, "I love you tomorrow")
    assert glosses(result) == ["TOMORROW", "I-LOVE-YOU"]


def test_unknown_word_is_fingerspelled_not_invented(db):
    result = run(db, "Hello Zed")
    zed = result["segments"][1]
    assert zed["kind"] == "fingerspelling"
    assert [letter["meaning"] for letter in zed["letters"]] == ["z", "e", "d"]


def test_unspellable_word_is_unsupported(db):
    result = run(db, "Hello 42")
    assert result["segments"][1]["kind"] == "unsupported"
    assert any("42" in w for w in result["warnings"])


def test_verified_only_mode_skips_drafts(db):
    result = run(db, "Hello", verified_only=True)
    assert result["status"] == "unsupported"
    assert result["segments"][0]["reason"].startswith("A sign exists")


def test_verified_signs_with_unreviewed_grammar_stay_partial(db):
    for sign in db.scalars(select(Sign).where(Sign.gloss.in_(["HELLO"]))):
        sign.verification_status = "verified"
    db.commit()
    result = run(db, "Hello", verified_only=True)
    assert result["segments"][0]["status"] == "verified"
    assert result["status"] == "partial"


def test_approved_translation_memory_is_verified(db):
    asl = db.scalar(select(SignLanguage).where(SignLanguage.code == "ase"))
    signs = {s.gloss: s for s in db.scalars(select(Sign).where(Sign.gloss.in_(["YOUR", "NAME", "WHAT"])))}
    for s in signs.values():
        s.verification_status = "verified"
    db.add(TranslationRecord(
        source_text="What is your name?", normalized_text=memory_key("What is your name?"),
        source_language="en", sign_language_id=asl.id, status="reviewed", review_status="approved",
        corrected_sign_ids=[signs["YOUR"].id, signs["NAME"].id, signs["WHAT"].id],
    ))
    db.commit()
    result = run(db, "what is your name")
    assert result["used_translation_memory"] is True
    assert result["status"] == "verified"
    assert glosses(result) == ["YOUR", "NAME", "WHAT"]


def test_language_without_signs_is_unsupported(db):
    result = run(db, "Hello", lang="bfi")
    assert result["status"] == "unsupported"
    assert "no signs" in result["warnings"][0]


def test_other_source_language_without_mt_is_unsupported(db):
    result = run(db, "Hola, ¿cómo estás?", source="es")
    assert result["status"] == "unsupported"
    assert "machine translation" in result["warnings"][0].lower()
