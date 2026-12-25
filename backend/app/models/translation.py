from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models._common import TimestampMixin


class TranslationRecord(TimestampMixin, Base):
    """A translation request and its result.

    Reviewers can correct the sign sequence and approve it; approved records act as a
    translation memory that the pipeline prefers over rule-based output.
    """

    __tablename__ = "translation_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    input_type: Mapped[str] = mapped_column(String(10), default="text")
    source_text: Mapped[str] = mapped_column(Text)
    normalized_text: Mapped[str] = mapped_column(Text, index=True)
    source_language: Mapped[str] = mapped_column(String(10))
    sign_language_id: Mapped[int] = mapped_column(ForeignKey("sign_languages.id"), index=True)
    status: Mapped[str] = mapped_column(String(20))
    gloss: Mapped[str] = mapped_column(Text, default="")
    result: Mapped[dict] = mapped_column(JSON, default=dict)

    # Users opt in before reviewers may see their sentence; reviewers' own entries are shared.
    shared_for_review: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    # "unreviewed", "approved" or "rejected"
    review_status: Mapped[str] = mapped_column(String(20), default="unreviewed", index=True)
    corrected_sign_ids: Mapped[list[int] | None] = mapped_column(JSON, nullable=True)
    reviewer_notes: Mapped[str] = mapped_column(Text, default="")
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    sign_language = relationship("SignLanguage")
