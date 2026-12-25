from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models._common import TimestampMixin, utcnow


class VerificationStatus(StrEnum):
    DRAFT = "draft"
    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    REJECTED = "rejected"


class Sign(TimestampMixin, Base):
    __tablename__ = "signs"
    __table_args__ = (UniqueConstraint("sign_language_id", "gloss", name="uq_sign_language_gloss"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    sign_language_id: Mapped[int] = mapped_column(ForeignKey("sign_languages.id"), index=True)
    gloss: Mapped[str] = mapped_column(String(120), index=True)
    meaning: Mapped[str] = mapped_column(String(255), index=True)
    alternative_meanings: Mapped[list[str]] = mapped_column(JSON, default=list)
    category: Mapped[str] = mapped_column(String(60), default="general", index=True)

    handshape: Mapped[str] = mapped_column(String(255), default="")
    hand_position: Mapped[str] = mapped_column(String(255), default="")
    movement_description: Mapped[str] = mapped_column(Text, default="")
    facial_expression: Mapped[str] = mapped_column(String(255), default="")

    # Phonological animation spec (see app.animation.spec.SignAnimation).
    animation: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    animation_asset_id: Mapped[int | None] = mapped_column(
        ForeignKey("animation_assets.id"), nullable=True
    )

    example_sentences: Mapped[list[str]] = mapped_column(JSON, default=list)
    verification_status: Mapped[str] = mapped_column(
        String(20), default=VerificationStatus.DRAFT, index=True
    )
    source: Mapped[str] = mapped_column(Text, default="")
    license: Mapped[str] = mapped_column(String(255), default="")
    notes: Mapped[str] = mapped_column(Text, default="")

    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    verified_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    language = relationship("SignLanguage", back_populates="signs")
    animation_asset = relationship("AnimationAsset")
    reviews = relationship("SignReview", back_populates="sign", cascade="all, delete-orphan")


class SignReview(Base):
    __tablename__ = "sign_reviews"

    id: Mapped[int] = mapped_column(primary_key=True)
    sign_id: Mapped[int] = mapped_column(ForeignKey("signs.id"), index=True)
    reviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    # "approved", "rejected" or "changes_requested"
    decision: Mapped[str] = mapped_column(String(30))
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    sign = relationship("Sign", back_populates="reviews")
    reviewer = relationship("User")
