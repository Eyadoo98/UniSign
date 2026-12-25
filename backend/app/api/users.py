from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select

from app.api.deps import DB, CurrentUser
from app.api.serializers import record_out
from app.core.security import hash_password, verify_password
from app.models import SignLanguage, TranslationRecord, User
from app.schemas import PasswordChange, TranslationRecordOut, UserOut, UserUpdate
from app.services.spoken_languages import SPOKEN_LANGUAGE_CODES

router = APIRouter(prefix="/users/me", tags=["users"])


@router.patch("", response_model=UserOut)
def update_me(body: UserUpdate, user: CurrentUser, db: DB) -> User:
    data = body.model_dump(exclude_unset=True)
    spoken = data.get("preferred_spoken_language")
    if spoken and spoken != "auto" and spoken not in SPOKEN_LANGUAGE_CODES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown spoken language")
    sign = data.get("preferred_sign_language")
    if sign and not db.scalar(select(SignLanguage.id).where(SignLanguage.code == sign)):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown sign language")
    for key, value in data.items():
        if value is not None:
            setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: PasswordChange, user: CurrentUser, db: DB) -> None:
    if not verify_password(body.current_password, user.hashed_password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    user.hashed_password = hash_password(body.new_password)
    db.commit()


@router.get("/translations", response_model=list[TranslationRecordOut])
def my_translations(
    user: CurrentUser,
    db: DB,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> list[TranslationRecordOut]:
    records = db.scalars(
        select(TranslationRecord)
        .where(TranslationRecord.user_id == user.id)
        .order_by(TranslationRecord.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return [record_out(r) for r in records]


@router.delete("/translations/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_translation(record_id: int, user: CurrentUser, db: DB) -> None:
    record = db.get(TranslationRecord, record_id)
    if record is None or record.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Translation not found")
    db.delete(record)
    db.commit()


@router.get("/stats")
def my_stats(user: CurrentUser, db: DB) -> dict:
    rows = db.execute(
        select(TranslationRecord.status, func.count())
        .where(TranslationRecord.user_id == user.id)
        .group_by(TranslationRecord.status)
    ).all()
    by_status = {status_: count for status_, count in rows}
    by_input = dict(
        db.execute(
            select(TranslationRecord.input_type, func.count())
            .where(TranslationRecord.user_id == user.id)
            .group_by(TranslationRecord.input_type)
        ).all()
    )
    return {"total": sum(by_status.values()), "by_status": by_status, "by_input_type": by_input}
