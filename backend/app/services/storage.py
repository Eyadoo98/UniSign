"""Object storage for 3D models, animation clips and datasets."""

from pathlib import Path
from typing import Protocol

from app.core.config import Settings


class StorageError(RuntimeError):
    pass


class Storage(Protocol):
    def save(self, key: str, data: bytes, content_type: str) -> str: ...

    def delete(self, key: str) -> None: ...


class LocalStorage:
    """Stores files on disk and serves them from the API's /media mount (development)."""

    def __init__(self, root: str, public_base_url: str) -> None:
        self.root = Path(root).resolve()
        self.public_base_url = public_base_url.rstrip("/")

    def _path(self, key: str) -> Path:
        path = (self.root / key).resolve()
        if self.root not in path.parents:
            raise StorageError("invalid storage key")
        return path

    def save(self, key: str, data: bytes, content_type: str) -> str:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return f"{self.public_base_url}/media/{key}"

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)


class S3Storage:
    """S3-compatible storage (AWS S3, Cloudflare R2, MinIO, DigitalOcean Spaces...)."""

    def __init__(self, settings: Settings) -> None:
        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise StorageError("STORAGE_BACKEND=s3 requires `pip install boto3`") from exc
        if not settings.s3_bucket:
            raise StorageError("S3_BUCKET is not configured")
        self.bucket = settings.s3_bucket
        self.client = boto3.client(
            "s3",
            region_name=settings.s3_region or None,
            endpoint_url=settings.s3_endpoint_url or None,
        )
        self.public_base_url = (
            settings.s3_public_base_url.rstrip("/")
            or f"https://{self.bucket}.s3.amazonaws.com"
        )

    def save(self, key: str, data: bytes, content_type: str) -> str:
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type)
        return f"{self.public_base_url}/{key}"

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)


def get_storage(settings: Settings) -> Storage:
    if settings.storage_backend == "s3":
        return S3Storage(settings)
    return LocalStorage(settings.local_storage_dir, settings.public_base_url)
