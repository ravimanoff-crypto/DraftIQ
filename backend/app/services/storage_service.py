"""Private resume file storage behind a pluggable interface (local disk dev, S3-compatible prod)."""

from __future__ import annotations

import os
import re
import uuid
from pathlib import Path
from typing import Protocol

from app.core.config import Settings, get_settings
from app.core.errors import AppError

_SAFE_KEY_RE = re.compile(r"^[a-f0-9]{32}\.pdf$")


def generate_storage_key() -> str:
    """Return a random server-generated object key (never derived from user filename)."""
    return f"{uuid.uuid4().hex}.pdf"


def _validate_storage_key(key: str) -> None:
    if not _SAFE_KEY_RE.match(key):
        raise AppError(
            status_code=400,
            code="INVALID_STORAGE_KEY",
            message="Invalid storage object key.",
        )


class StorageBackend(Protocol):
    def save(self, key: str, data: bytes, content_type: str = "application/pdf") -> str:
        """Persist bytes under key and return the stored key."""

    def read(self, key: str) -> bytes:
        """Read and return raw bytes for key."""

    def delete(self, key: str) -> None:
        """Delete key if it exists (idempotent)."""

    def exists(self, key: str) -> bool:
        """Return True if key is currently stored."""


class LocalStorageBackend:
    """Stores uploaded PDFs inside a private directory with path-traversal protection."""

    def __init__(self, base_dir: str | Path) -> None:
        self.base_dir = Path(base_dir).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_path(self, key: str) -> Path:
        _validate_storage_key(key)
        candidate = (self.base_dir / key).resolve()
        if not candidate.is_relative_to(self.base_dir):
            raise AppError(
                status_code=400,
                code="INVALID_STORAGE_KEY",
                message="Invalid storage path.",
            )
        return candidate

    def save(self, key: str, data: bytes, content_type: str = "application/pdf") -> str:
        target = self._resolve_path(key)
        tmp_path = target.with_suffix(".pdf.tmp")
        try:
            tmp_path.write_bytes(data)
            os.replace(tmp_path, target)
            return key
        except OSError as exc:
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
            raise AppError(
                status_code=500,
                code="STORAGE_ERROR",
                message="Could not store the uploaded file right now.",
            ) from exc

    def read(self, key: str) -> bytes:
        target = self._resolve_path(key)
        if not target.is_file():
            raise AppError(
                status_code=404,
                code="RESOURCE_NOT_FOUND",
                message="Stored file could not be found.",
            )
        try:
            return target.read_bytes()
        except OSError as exc:
            raise AppError(
                status_code=500,
                code="STORAGE_ERROR",
                message="Could not read the stored file right now.",
            ) from exc

    def delete(self, key: str) -> None:
        target = self._resolve_path(key)
        try:
            target.unlink(missing_ok=True)
        except OSError as exc:
            raise AppError(
                status_code=500,
                code="STORAGE_ERROR",
                message="Could not delete the stored file right now.",
            ) from exc

    def exists(self, key: str) -> bool:
        target = self._resolve_path(key)
        return target.is_file()


class S3StorageBackend:
    """Private S3-compatible object storage adapter (Cloudflare R2 / AWS S3 / Backblaze B2).

    Uses a lazy boto3 import so local development does not require cloud SDK dependencies.
    """

    def __init__(self, settings: Settings) -> None:
        self.bucket = settings.s3_bucket
        self.endpoint_url = settings.s3_endpoint_url or None
        self.region = settings.s3_region or None
        self.access_key = settings.s3_access_key_id
        self.secret_key = settings.s3_secret_access_key

    def _client(self):
        if not self.bucket or not self.access_key or not self.secret_key:
            raise AppError(
                status_code=503,
                code="STORAGE_NOT_CONFIGURED",
                message="Cloud object storage credentials are not configured.",
            )
        try:
            import boto3  # type: ignore[import-not-found]
        except ImportError as exc:
            raise AppError(
                status_code=503,
                code="STORAGE_NOT_CONFIGURED",
                message="Cloud storage SDK (boto3) is not installed.",
            ) from exc
        return boto3.client(
            "s3",
            endpoint_url=self.endpoint_url,
            region_name=self.region,
            aws_access_key_id=self.access_key,
            aws_secret_access_key=self.secret_key,
        )

    def save(self, key: str, data: bytes, content_type: str = "application/pdf") -> str:
        _validate_storage_key(key)
        client = self._client()
        client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
        )
        return key

    def read(self, key: str) -> bytes:
        _validate_storage_key(key)
        client = self._client()
        obj = client.get_object(Bucket=self.bucket, Key=key)
        return obj["Body"].read()

    def delete(self, key: str) -> None:
        _validate_storage_key(key)
        client = self._client()
        client.delete_object(Bucket=self.bucket, Key=key)

    def exists(self, key: str) -> bool:
        _validate_storage_key(key)
        client = self._client()
        try:
            client.head_object(Bucket=self.bucket, Key=key)
            return True
        except Exception:
            return False


def get_storage_backend(settings: Settings | None = None) -> StorageBackend:
    cfg = settings or get_settings()
    if cfg.storage_backend == "s3":
        return S3StorageBackend(cfg)
    storage_dir = Path(cfg.upload_storage_dir)
    if not storage_dir.is_absolute():
        backend_root = Path(__file__).resolve().parents[2]
        storage_dir = backend_root / storage_dir
    return LocalStorageBackend(storage_dir)


def storage_dependency() -> StorageBackend:
    """Zero-arg FastAPI dependency wrapper (avoids exposing Settings in OpenAPI)."""
    return get_storage_backend()
