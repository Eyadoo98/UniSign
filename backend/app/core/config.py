import secrets
import warnings
from functools import lru_cache
from typing import Annotated, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Signova AI"
    environment: Literal["development", "test", "production"] = "development"
    api_prefix: str = "/api/v1"

    secret_key: str = ""
    access_token_expire_minutes: int = 60 * 24
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]

    database_url: str = "sqlite:///./signova.db"

    allow_unverified_signs: bool = True

    speech_provider: Literal["none", "openai", "local"] = "none"
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    whisper_model: str = "whisper-1"
    local_whisper_model: str = "base"
    max_audio_mb: int = 25

    mt_provider: Literal["none", "openai"] = "none"
    mt_model: str = "gpt-4o-mini"

    storage_backend: Literal["local", "s3"] = "local"
    local_storage_dir: str = "./media"
    public_base_url: str = "http://localhost:8000"
    s3_bucket: str = ""
    s3_region: str = ""
    s3_endpoint_url: str = ""
    s3_public_base_url: str = ""

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip().startswith("["):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @model_validator(mode="after")
    def _check_secret(self) -> "Settings":
        if not self.secret_key:
            if self.environment == "production":
                raise ValueError("SECRET_KEY must be set in production")
            warnings.warn(
                "SECRET_KEY is not set; using an ephemeral key. Tokens will be invalid after restart.",
                stacklevel=2,
            )
            self.secret_key = secrets.token_urlsafe(48)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
