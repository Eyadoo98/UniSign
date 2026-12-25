from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.api.deps import DB
from app.api.serializers import sign_out
from app.models import Sign, SignLanguage
from app.schemas import SignOut, SignPage

router = APIRouter(prefix="/signs", tags=["signs"])


@router.get("", response_model=SignPage)
def list_signs(
    db: DB,
    language: str | None = None,
    q: str | None = Query(default=None, max_length=100),
    category: str | None = None,
    status_: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> SignPage:
    query = select(Sign).join(SignLanguage)
    if language:
        query = query.where(SignLanguage.code == language)
    if category:
        query = query.where(Sign.category == category)
    if status_:
        query = query.where(Sign.verification_status == status_)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.where(or_(Sign.gloss.ilike(pattern), Sign.meaning.ilike(pattern)))

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    items = db.scalars(
        query.options(selectinload(Sign.language), selectinload(Sign.animation_asset))
        .order_by(Sign.category, Sign.gloss)
        .limit(limit)
        .offset(offset)
    ).all()
    return SignPage(items=[sign_out(s) for s in items], total=total, limit=limit, offset=offset)


@router.get("/categories", response_model=list[dict])
def list_categories(db: DB, language: str | None = None) -> list[dict]:
    query = select(Sign.category, func.count()).join(SignLanguage).group_by(Sign.category)
    if language:
        query = query.where(SignLanguage.code == language)
    return [{"category": c, "count": n} for c, n in db.execute(query.order_by(Sign.category)).all()]


@router.get("/{sign_id}", response_model=SignOut)
def get_sign(sign_id: int, db: DB) -> SignOut:
    sign = db.get(Sign, sign_id)
    if sign is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Sign not found")
    return sign_out(sign)
