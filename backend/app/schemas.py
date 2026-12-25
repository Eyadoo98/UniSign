from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.animation.spec import validate_animation


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- Users & auth ----

class UserOut(ORMModel):
    id: int
    email: str
    full_name: str
    role: str
    preferred_spoken_language: str
    preferred_sign_language: str
    playback_speed: float
    created_at: datetime


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=120)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    preferred_spoken_language: str | None = None
    preferred_sign_language: str | None = None
    playback_speed: float | None = Field(default=None, ge=0.25, le=2.0)


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class RoleUpdate(BaseModel):
    role: Literal["user", "reviewer", "admin"]


# ---- Languages ----

class SignLanguageOut(ORMModel):
    id: int
    code: str
    name: str
    native_name: str
    region: str
    description: str
    grammar_profile: str
    gloss_language: str
    fingerspelling: str
    status: str
    sign_counts: dict[str, int] = {}


class SpokenLanguageOut(BaseModel):
    code: str
    name: str
    native_name: str
    rtl: bool
    speech: bool


# ---- Signs ----

class SignBase(BaseModel):
    gloss: str = Field(min_length=1, max_length=120)
    meaning: str = Field(min_length=1, max_length=255)
    alternative_meanings: list[str] = []
    category: str = Field(default="general", max_length=60)
    handshape: str = ""
    hand_position: str = ""
    movement_description: str = ""
    facial_expression: str = ""
    animation: dict | None = None
    animation_asset_id: int | None = None
    example_sentences: list[str] = []
    notes: str = ""

    @field_validator("gloss")
    @classmethod
    def _gloss(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("animation")
    @classmethod
    def _animation(cls, value: dict | None) -> dict | None:
        return validate_animation(value)


class SignCreate(SignBase):
    sign_language: str
    source: str = Field(min_length=1, description="Where this sign description comes from")
    license: str = Field(min_length=1, description="Licence under which it may be used")


class SignUpdate(BaseModel):
    gloss: str | None = None
    meaning: str | None = None
    alternative_meanings: list[str] | None = None
    category: str | None = None
    handshape: str | None = None
    hand_position: str | None = None
    movement_description: str | None = None
    facial_expression: str | None = None
    animation: dict | None = None
    animation_asset_id: int | None = None
    example_sentences: list[str] | None = None
    source: str | None = None
    license: str | None = None
    notes: str | None = None

    @field_validator("gloss")
    @classmethod
    def _gloss(cls, value: str | None) -> str | None:
        return value.strip().upper() if value else value

    @field_validator("animation")
    @classmethod
    def _animation(cls, value: dict | None) -> dict | None:
        return validate_animation(value)


class SignOut(ORMModel):
    id: int
    sign_language_code: str
    gloss: str
    meaning: str
    alternative_meanings: list[str]
    category: str
    handshape: str
    hand_position: str
    movement_description: str
    facial_expression: str
    animation: dict | None
    animation_asset_id: int | None
    asset_url: str | None
    example_sentences: list[str]
    verification_status: str
    source: str
    license: str
    notes: str
    verified_at: datetime | None
    created_at: datetime
    updated_at: datetime


class SignPage(BaseModel):
    items: list[SignOut]
    total: int
    limit: int
    offset: int


class ReviewIn(BaseModel):
    decision: Literal["approved", "rejected", "changes_requested"]
    notes: str = ""


class ReviewOut(ORMModel):
    id: int
    sign_id: int
    reviewer_id: int
    reviewer_name: str
    decision: str
    notes: str
    created_at: datetime


# ---- Translation ----

class TranslateIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    source_language: str = "auto"
    sign_language: str = "ase"
    verified_only: bool = False
    input_type: Literal["text", "audio"] = "text"
    share_for_review: bool = False


class TranslateOut(BaseModel):
    id: int | None
    status: Literal["verified", "partial", "unsupported"]
    gloss: str
    input_text: str
    normalized_text: str
    source_language: str
    language_detection: dict
    sign_language: dict
    grammar_profile: dict
    include_unverified: bool
    machine_translation: dict | None
    used_translation_memory: bool
    segments: list[dict]
    sentences: list[dict]
    warnings: list[str]
    notes: list[str]


class TranslationRecordOut(ORMModel):
    id: int
    created_at: datetime
    input_type: str
    source_text: str
    source_language: str
    sign_language_code: str
    status: str
    gloss: str
    review_status: str
    reviewer_notes: str
    corrected_sign_ids: list[int] | None


class TranslationReviewIn(BaseModel):
    decision: Literal["approved", "rejected"]
    corrected_glosses: list[str] | None = Field(
        default=None, description="Sign glosses in signing order; required to approve"
    )
    notes: str = ""


class MemoryEntryIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    sign_language: str
    glosses: list[str] = Field(min_length=1)
    notes: str = ""


# ---- Assets & import ----

class AssetOut(ORMModel):
    id: int
    filename: str
    content_type: str
    format: str
    url: str
    size_bytes: int
    source: str
    license: str
    sign_language_id: int | None
    created_at: datetime


class ImportResult(BaseModel):
    created: list[str]
    skipped: list[str]
    errors: list[dict]


class TranscriptOut(BaseModel):
    text: str
    language: str | None
    duration_seconds: float | None
    provider: str
