"""Dictionary management and review workflow for reviewers and administrators."""

import json
import uuid
from pathlib import PurePath

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile, status
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.animation.sigml import parse_sigml
from app.api.deps import DB, Admin, AppSettings, Reviewer
from app.api.serializers import record_out, sign_out
from app.models import AnimationAsset, Sign, SignLanguage, SignReview, TranslationRecord, User
from app.models._common import utcnow
from app.models.sign import VerificationStatus
from app.schemas import (
    AssetOut,
    ImportResult,
    MemoryEntryIn,
    ReviewIn,
    ReviewOut,
    RoleUpdate,
    SignCreate,
    SignOut,
    SignUpdate,
    TranslationRecordOut,
    TranslationReviewIn,
    UserOut,
)
from app.services.storage import StorageError, get_storage
from app.services.translation.text import memory_key

router = APIRouter(prefix="/admin", tags=["admin"])

ASSET_FORMATS = {".glb": "glb", ".gltf": "gltf", ".fbx": "fbx", ".bvh": "bvh", ".sigml": "sigml",
                 ".xml": "sigml", ".json": "json"}
MAX_ASSET_MB = 50


def _language(db, code: str) -> SignLanguage:
    language = db.scalar(select(SignLanguage).where(SignLanguage.code == code))
    if language is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Sign language '{code}' not found")
    return language


def _sign(db, sign_id: int) -> Sign:
    sign = db.get(Sign, sign_id)
    if sign is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Sign not found")
    return sign


def _commit(db) -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "A sign with this gloss already exists") from exc


# ---- Signs ----

@router.post("/signs", response_model=SignOut, status_code=status.HTTP_201_CREATED)
def create_sign(body: SignCreate, db: DB, user: Reviewer) -> SignOut:
    language = _language(db, body.sign_language)
    data = body.model_dump(exclude={"sign_language"})
    sign = Sign(**data, sign_language_id=language.id, created_by_id=user.id,
                verification_status=VerificationStatus.PENDING_REVIEW)
    db.add(sign)
    _commit(db)
    db.refresh(sign)
    return sign_out(sign)


@router.put("/signs/{sign_id}", response_model=SignOut)
def update_sign(sign_id: int, body: SignUpdate, db: DB, user: Reviewer) -> SignOut:
    sign = _sign(db, sign_id)
    changes = body.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(sign, key, value)
    # Any substantive edit invalidates a previous verification.
    if changes and sign.verification_status == VerificationStatus.VERIFIED:
        sign.verification_status = VerificationStatus.PENDING_REVIEW
        sign.verified_by_id = None
        sign.verified_at = None
    _commit(db)
    db.refresh(sign)
    return sign_out(sign)


@router.delete("/signs/{sign_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sign(sign_id: int, db: DB, user: Admin) -> None:
    db.delete(_sign(db, sign_id))
    db.commit()


@router.post("/signs/{sign_id}/submit", response_model=SignOut)
def submit_for_review(sign_id: int, db: DB, user: Reviewer) -> SignOut:
    sign = _sign(db, sign_id)
    if sign.verification_status in (VerificationStatus.DRAFT, VerificationStatus.REJECTED):
        sign.verification_status = VerificationStatus.PENDING_REVIEW
        db.commit()
    return sign_out(sign)


@router.post("/signs/{sign_id}/review", response_model=SignOut)
def review_sign(sign_id: int, body: ReviewIn, db: DB, user: Reviewer) -> SignOut:
    sign = _sign(db, sign_id)
    if body.decision == "approved":
        if sign.created_by_id == user.id and not user.is_admin:
            raise HTTPException(status.HTTP_403_FORBIDDEN,
                                "A different reviewer must approve signs you created")
        if not sign.animation and not sign.animation_asset_id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                                "A sign needs animation data before it can be verified")
        if not sign.source or not sign.license:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                                "A sign needs source and licence information before it can be verified")
        sign.verification_status = VerificationStatus.VERIFIED
        sign.verified_by_id = user.id
        sign.verified_at = utcnow()
    elif body.decision == "rejected":
        sign.verification_status = VerificationStatus.REJECTED
        sign.verified_by_id = None
        sign.verified_at = None
    else:
        sign.verification_status = VerificationStatus.DRAFT
    db.add(SignReview(sign_id=sign.id, reviewer_id=user.id, decision=body.decision, notes=body.notes))
    db.commit()
    db.refresh(sign)
    return sign_out(sign)


@router.get("/signs/{sign_id}/reviews", response_model=list[ReviewOut])
def sign_reviews(sign_id: int, db: DB, user: Reviewer) -> list[ReviewOut]:
    sign = _sign(db, sign_id)
    return [
        ReviewOut(
            id=r.id, sign_id=r.sign_id, reviewer_id=r.reviewer_id,
            reviewer_name=r.reviewer.full_name or r.reviewer.email,
            decision=r.decision, notes=r.notes, created_at=r.created_at,
        )
        for r in sorted(sign.reviews, key=lambda r: r.created_at, reverse=True)
    ]


# ---- Assets ----

@router.post("/assets", response_model=AssetOut, status_code=status.HTTP_201_CREATED)
async def upload_asset(
    db: DB,
    settings: AppSettings,
    user: Reviewer,
    file: UploadFile = File(...),
    source: str = Form(...),
    license: str = Form(...),
    sign_language: str | None = Form(default=None),
    sign_id: int | None = Form(default=None),
) -> AnimationAsset:
    suffix = PurePath(file.filename or "").suffix.lower()
    fmt = ASSET_FORMATS.get(suffix)
    if fmt is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                            f"Supported formats: {', '.join(sorted(ASSET_FORMATS))}")
    data = await file.read(MAX_ASSET_MB * 1024 * 1024 + 1)
    if len(data) > MAX_ASSET_MB * 1024 * 1024:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, f"File exceeds {MAX_ASSET_MB} MB")

    language = _language(db, sign_language) if sign_language else None
    key = f"animations/{language.code if language else 'shared'}/{uuid.uuid4().hex}{suffix}"
    content_type = file.content_type or "application/octet-stream"
    try:
        url = get_storage(settings).save(key, data, content_type)
    except StorageError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)) from exc

    asset = AnimationAsset(
        sign_language_id=language.id if language else None, filename=file.filename or key,
        content_type=content_type, format=fmt, storage_key=key, url=url, size_bytes=len(data),
        source=source, license=license, uploaded_by_id=user.id,
    )
    db.add(asset)
    db.flush()
    if sign_id is not None:
        sign = _sign(db, sign_id)
        sign.animation_asset_id = asset.id
        if sign.verification_status == VerificationStatus.VERIFIED:
            sign.verification_status = VerificationStatus.PENDING_REVIEW
    db.commit()
    db.refresh(asset)
    return asset


@router.get("/assets", response_model=list[AssetOut])
def list_assets(db: DB, user: Reviewer) -> list[AnimationAsset]:
    return list(db.scalars(select(AnimationAsset).order_by(AnimationAsset.created_at.desc())).all())


# ---- Dataset import ----

@router.post("/import/json", response_model=ImportResult)
async def import_json(
    db: DB, user: Reviewer, file: UploadFile = File(...), sign_language: str = Form(...),
    source: str = Form(...), license: str = Form(...),
) -> ImportResult:
    """Import a JSON array of sign objects. Everything enters as pending review."""
    language = _language(db, sign_language)
    try:
        rows = json.loads(await file.read())
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"Invalid JSON: {exc}") from exc
    if not isinstance(rows, list):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Expected a JSON array of signs")

    existing = set(db.scalars(select(Sign.gloss).where(Sign.sign_language_id == language.id)).all())
    result = ImportResult(created=[], skipped=[], errors=[])
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            result.errors.append({"index": i, "error": "row is not an object"})
            continue
        try:
            payload = SignCreate.model_validate(
                {"source": source, "license": license, **row, "sign_language": sign_language}
            )
        except ValidationError as exc:
            result.errors.append({"index": i, "gloss": row.get("gloss"), "error": exc.errors(include_url=False)})
            continue
        if payload.gloss in existing:
            result.skipped.append(payload.gloss)
            continue
        db.add(Sign(**payload.model_dump(exclude={"sign_language"}), sign_language_id=language.id,
                    created_by_id=user.id, verification_status=VerificationStatus.PENDING_REVIEW))
        existing.add(payload.gloss)
        result.created.append(payload.gloss)
    db.commit()
    return result


@router.post("/import/sigml", response_model=ImportResult)
async def import_sigml(
    db: DB, user: Reviewer, file: UploadFile = File(...), sign_language: str = Form(...),
    source: str = Form(...), license: str = Form(...),
) -> ImportResult:
    """Import signs from SiGML. Only a mapped subset of HamNoSys is supported."""
    language = _language(db, sign_language)
    try:
        parsed = parse_sigml((await file.read()).decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc

    existing = set(db.scalars(select(Sign.gloss).where(Sign.sign_language_id == language.id)).all())
    result = ImportResult(created=[], skipped=[], errors=[])
    for item in parsed:
        if item.error or item.animation is None:
            result.errors.append({"gloss": item.gloss, "error": item.error})
            continue
        if item.gloss in existing:
            result.skipped.append(item.gloss)
            continue
        notes = "Imported from SiGML."
        if item.unmapped:
            notes += " Unmapped HamNoSys symbols (not animated): " + ", ".join(item.unmapped)
        db.add(Sign(
            sign_language_id=language.id, gloss=item.gloss, meaning=item.gloss.lower().replace("-", " "),
            alternative_meanings=[], category="imported", animation=item.animation, source=source,
            license=license, notes=notes, created_by_id=user.id,
            verification_status=VerificationStatus.DRAFT,
        ))
        existing.add(item.gloss)
        result.created.append(item.gloss)
    db.commit()
    return result


# ---- Translation review / translation memory ----

def _resolve_glosses(db, language_id: int, glosses: list[str]) -> list[int]:
    ids = []
    missing = []
    for gloss in glosses:
        sign = db.scalar(select(Sign).where(Sign.sign_language_id == language_id,
                                            Sign.gloss == gloss.strip().upper()))
        if sign is None or sign.verification_status == VerificationStatus.REJECTED:
            missing.append(gloss)
        else:
            ids.append(sign.id)
    if missing:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                            f"Unknown or rejected glosses: {', '.join(missing)}")
    return ids


@router.get("/translations", response_model=list[TranslationRecordOut])
def review_queue(
    db: DB, user: Reviewer, review_status: str = Query(default="unreviewed"),
    limit: int = Query(default=50, ge=1, le=200),
) -> list[TranslationRecordOut]:
    records = db.scalars(
        select(TranslationRecord)
        .where(TranslationRecord.shared_for_review.is_(True),
               TranslationRecord.review_status == review_status)
        .order_by(TranslationRecord.created_at.desc()).limit(limit)
    ).all()
    return [record_out(r) for r in records]


@router.post("/translations/{record_id}/review", response_model=TranslationRecordOut)
def review_translation(record_id: int, body: TranslationReviewIn, db: DB, user: Reviewer) -> TranslationRecordOut:
    record = db.get(TranslationRecord, record_id)
    if record is None or not record.shared_for_review:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Translation not found")
    if body.decision == "approved":
        if not body.corrected_glosses:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                                "Provide the approved gloss sequence")
        record.corrected_sign_ids = _resolve_glosses(db, record.sign_language_id, body.corrected_glosses)
    record.review_status = body.decision
    record.reviewer_notes = body.notes
    record.reviewed_by_id = user.id
    record.reviewed_at = utcnow()
    db.commit()
    return record_out(record)


@router.post("/translation-memory", response_model=TranslationRecordOut, status_code=status.HTTP_201_CREATED)
def add_memory_entry(body: MemoryEntryIn, db: DB, user: Reviewer) -> TranslationRecordOut:
    """Record a reviewer-authored, approved translation for a sentence."""
    language = _language(db, body.sign_language)
    sign_ids = _resolve_glosses(db, language.id, body.glosses)
    record = TranslationRecord(
        user_id=user.id, input_type="text", source_text=body.text,
        normalized_text=memory_key(body.text), source_language=language.gloss_language,
        sign_language_id=language.id, status="reviewed", gloss=" ".join(g.upper() for g in body.glosses),
        result={}, shared_for_review=True, review_status="approved", corrected_sign_ids=sign_ids,
        reviewer_notes=body.notes, reviewed_by_id=user.id, reviewed_at=utcnow(),
    )
    db.add(record)
    db.commit()
    return record_out(record)


# ---- Users & stats ----

@router.get("/users", response_model=list[UserOut])
def list_users(db: DB, user: Admin) -> list[User]:
    return list(db.scalars(select(User).order_by(User.created_at.desc())).all())


@router.patch("/users/{user_id}/role", response_model=UserOut)
def set_role(user_id: int, body: RoleUpdate, db: DB, admin: Admin) -> User:
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    if target.id == admin.id and body.role != "admin":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot remove your own admin role")
    target.role = body.role
    db.commit()
    db.refresh(target)
    return target


@router.get("/stats")
def stats(db: DB, user: Reviewer) -> dict:
    by_status = dict(db.execute(select(Sign.verification_status, func.count())
                                .group_by(Sign.verification_status)).all())
    return {
        "signs_by_status": by_status,
        "pending_translation_reviews": db.scalar(
            select(func.count()).select_from(TranslationRecord).where(
                TranslationRecord.shared_for_review.is_(True),
                TranslationRecord.review_status == "unreviewed")) or 0,
        "users": db.scalar(select(func.count()).select_from(User)) or 0,
        "translations": db.scalar(select(func.count()).select_from(TranslationRecord)) or 0,
    }
