from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.api.deps import DB, AppSettings, OptionalUser
from app.models import SignLanguage, TranslationRecord
from app.schemas import TranslateIn, TranslateOut
from app.services.translation.pipeline import TranslationInputError, TranslationPipeline

router = APIRouter(tags=["translation"])


@router.post("/translate", response_model=TranslateOut)
def translate(body: TranslateIn, db: DB, settings: AppSettings, user: OptionalUser) -> dict:
    pipeline = TranslationPipeline(db, settings)
    try:
        outcome = pipeline.run(body.text, body.source_language, body.sign_language, body.verified_only)
    except TranslationInputError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc

    record_id = None
    if user is not None:
        language_id = db.scalar(select(SignLanguage.id).where(SignLanguage.code == body.sign_language))
        record = TranslationRecord(
            user_id=user.id,
            input_type=body.input_type,
            source_text=body.text,
            normalized_text=outcome.normalized_text,
            source_language=outcome.source_language,
            sign_language_id=language_id,
            status=outcome.status,
            gloss=outcome.gloss,
            result=outcome.payload,
            shared_for_review=body.share_for_review or user.is_reviewer,
        )
        db.add(record)
        db.commit()
        record_id = record.id

    return {**outcome.payload, "id": record_id}
