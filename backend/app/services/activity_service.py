"""Metadata-only activity logging helper (never records secrets, tokens, or resume text)."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.models.activity import UserActivity


def record_activity(
    db: Session,
    *,
    action: str,
    status_code: int,
    request_id: str,
    user_id: UUID | None = None,
    resource_type: str | None = None,
    resource_id: UUID | None = None,
) -> None:
    entry = UserActivity(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        status_code=status_code,
        request_id=request_id,
    )
    db.add(entry)
    db.commit()
