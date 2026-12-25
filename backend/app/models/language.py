from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models._common import TimestampMixin


class SignLanguage(TimestampMixin, Base):
    """A sign language with its own lexicon, grammar profile and fingerspelling system."""

    __tablename__ = "sign_languages"

    id: Mapped[int] = mapped_column(primary_key=True)
    # ISO 639-3 code where one exists (e.g. "ase" for ASL, "bfi" for BSL).
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    native_name: Mapped[str] = mapped_column(String(120), default="")
    region: Mapped[str] = mapped_column(String(120), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    # Key into the grammar profile registry (app.services.translation.grammar).
    grammar_profile: Mapped[str] = mapped_column(String(40), default="generic")
    # Spoken language whose words are used to look up signs in this lexicon.
    gloss_language: Mapped[str] = mapped_column(String(10), default="en")
    # "one_handed", "two_handed" or "none"
    fingerspelling: Mapped[str] = mapped_column(String(20), default="none")
    # "active" (lexicon in use) or "in_development" (infrastructure only)
    status: Mapped[str] = mapped_column(String(20), default="in_development")

    signs = relationship("Sign", back_populates="language", cascade="all, delete-orphan")
