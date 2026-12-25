from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from app.api.deps import DB
from app.models import Sign, SignLanguage
from app.schemas import SignLanguageOut, SpokenLanguageOut
from app.services import spoken_languages

router = APIRouter(prefix="/languages", tags=["languages"])


def _counts(db, language_id: int | None = None) -> dict[int, dict[str, int]]:
    query = select(Sign.sign_language_id, Sign.verification_status, func.count()).group_by(
        Sign.sign_language_id, Sign.verification_status
    )
    if language_id is not None:
        query = query.where(Sign.sign_language_id == language_id)
    counts: dict[int, dict[str, int]] = {}
    for lang_id, status_, count in db.execute(query).all():
        counts.setdefault(lang_id, {})[status_] = count
    return counts


def _out(language: SignLanguage, counts: dict[int, dict[str, int]]) -> SignLanguageOut:
    out = SignLanguageOut.model_validate(language)
    out.sign_counts = counts.get(language.id, {})
    return out


@router.get("/sign", response_model=list[SignLanguageOut])
def list_sign_languages(db: DB) -> list[SignLanguageOut]:
    languages = db.scalars(select(SignLanguage).order_by(SignLanguage.status, SignLanguage.name)).all()
    counts = _counts(db)
    return [_out(lang, counts) for lang in languages]


@router.get("/sign/{code}", response_model=SignLanguageOut)
def get_sign_language(code: str, db: DB) -> SignLanguageOut:
    language = db.scalar(select(SignLanguage).where(SignLanguage.code == code))
    if language is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Sign language not found")
    return _out(language, _counts(db, language.id))


@router.get("/spoken", response_model=list[SpokenLanguageOut])
def list_spoken_languages() -> list[dict]:
    return spoken_languages.as_dicts()
