"""Schema for a sign's phonological animation description.

A sign is described the way sign-language linguists describe it: handshape, location,
palm orientation and movement over time, plus non-manual markers. The avatar turns
this into joint rotations; nothing here is generated or guessed at runtime.
"""

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.animation.phonology import (
    FACIAL_EXPRESSIONS,
    HANDSHAPES,
    HEAD_MOVEMENTS,
    LOCATIONS,
    is_valid_direction,
)


class HandKeyframe(BaseModel):
    t: float = Field(ge=0.0, le=1.0, description="Normalized time within the sign")
    handshape: str
    location: str
    offset: tuple[float, float, float] = Field(
        default=(0.0, 0.0, 0.0),
        description="Metres added to the location as (lateral, up, forward); lateral>0 is outward",
    )
    palm: str = Field(description="Direction the palm faces, e.g. 'forward' or 'back+up'")
    fingers: str = Field(description="Direction the extended fingers point, e.g. 'up'")
    path: Literal["line", "arc"] = "line"

    @field_validator("handshape")
    @classmethod
    def _handshape(cls, value: str) -> str:
        if value not in HANDSHAPES:
            raise ValueError(f"unknown handshape '{value}'")
        return value

    @field_validator("location")
    @classmethod
    def _location(cls, value: str) -> str:
        if value not in LOCATIONS:
            raise ValueError(f"unknown location '{value}'")
        return value

    @field_validator("palm", "fingers")
    @classmethod
    def _direction(cls, value: str) -> str:
        if not is_valid_direction(value):
            raise ValueError(f"invalid direction '{value}'")
        return value


class HandTrack(BaseModel):
    keyframes: list[HandKeyframe] = Field(min_length=1)

    @model_validator(mode="after")
    def _sorted(self) -> "HandTrack":
        times = [kf.t for kf in self.keyframes]
        if times != sorted(times):
            raise ValueError("keyframes must be ordered by t")
        return self


class NonManual(BaseModel):
    facial: str = "neutral"
    head: str = "none"

    @field_validator("facial")
    @classmethod
    def _facial(cls, value: str) -> str:
        if value not in FACIAL_EXPRESSIONS:
            raise ValueError(f"unknown facial expression '{value}'")
        return value

    @field_validator("head")
    @classmethod
    def _head(cls, value: str) -> str:
        if value not in HEAD_MOVEMENTS:
            raise ValueError(f"unknown head movement '{value}'")
        return value


class SignAnimation(BaseModel):
    version: Literal[1] = 1
    duration_ms: int = Field(default=900, ge=200, le=5000)
    repeat: int = Field(default=1, ge=1, le=5)
    dominant: HandTrack
    non_dominant: HandTrack | None = None
    # When true and non_dominant is omitted, the non-dominant hand mirrors the dominant one.
    symmetric: bool = False
    nonmanual: NonManual = Field(default_factory=NonManual)

    @model_validator(mode="after")
    def _relative_locations(self) -> "SignAnimation":
        uses_nd = any(kf.location.startswith("nd_") for kf in self.dominant.keyframes)
        if uses_nd and self.non_dominant is None:
            raise ValueError("locations relative to the non-dominant hand need a non_dominant track")
        if self.non_dominant and any(
            kf.location.startswith("nd_") for kf in self.non_dominant.keyframes
        ):
            raise ValueError("the non-dominant track cannot reference itself")
        return self


def validate_animation(data: dict | None) -> dict | None:
    if data is None:
        return None
    return SignAnimation.model_validate(data).model_dump(mode="json")
