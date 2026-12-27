"""Retention cleanup service for expired sessions, old activity logs, and stale failed uploads.

Can be executed via the admin-only API endpoint or as a scheduled CLI job:
    python -m app.services.retention_service
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_session_factory
from app.models.activity import UserActivity
from app.models.resume import Resume
from app.models.user import RefreshSession
from app.services.storage_service import StorageBackend, get_storage_backend

logger = logging.getLogger("draftiq.retention")


def cleanup_expired_data(
    db: Session,
    *,
    storage: StorageBackend | None = None,
    settings: Settings | None = None,
) -> dict[str, int]:
    """Delete expired/revoked refresh sessions, old activity metadata, and stale failed PDFs.

    Returns aggregate integer counts only (never logs PII, filenames, or resume text).
    """
    cfg = settings or get_settings()
    store = storage or get_storage_backend(cfg)
    now = datetime.now(timezone.utc)

    session_cutoff = now - timedelta(days=cfg.retention_refresh_session_days)
    activity_cutoff = now - timedelta(days=cfg.retention_activity_days)
    failed_cutoff = now - timedelta(days=cfg.retention_failed_resume_days)

    deleted_sessions = db.execute(
        delete(RefreshSession).where(
            or_(
                RefreshSession.expires_at < session_cutoff,
                (RefreshSession.revoked_at.is_not(None)) & (RefreshSession.revoked_at < session_cutoff),
            )
        )
    ).rowcount or 0

    deleted_activity = db.execute(
        delete(UserActivity).where(UserActivity.created_at < activity_cutoff)
    ).rowcount or 0

    stale_failed = db.execute(
        select(Resume.id, Resume.storage_key).where(
            Resume.status == "failed",
            Resume.updated_at < failed_cutoff,
        )
    ).all()

    failed_ids = [row[0] for row in stale_failed]
    failed_keys = [row[1] for row in stale_failed]
    if failed_ids:
        db.execute(delete(Resume).where(Resume.id.in_(failed_ids)))

    db.commit()

    storage_deleted = 0
    storage_errors = 0
    for key in failed_keys:
        try:
            store.delete(key)
            storage_deleted += 1
        except Exception:
            storage_errors += 1
            logger.warning("Failed to delete expired storage object during retention cleanup")

    summary = {
        "deleted_refresh_sessions": int(deleted_sessions),
        "deleted_activity_rows": int(deleted_activity),
        "deleted_failed_resumes": len(failed_ids),
        "deleted_storage_files": storage_deleted,
        "storage_delete_errors": storage_errors,
    }
    logger.info("retention_cleanup=%s", json.dumps(summary))
    return summary


def main() -> None:
    db = get_session_factory()()
    try:
        result = cleanup_expired_data(db)
        print(json.dumps(result, indent=2))
    finally:
        db.close()


if __name__ == "__main__":
    main()
