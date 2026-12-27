"""Authentication business logic: register, login, rotating refresh tokens, reuse detection, logout."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.models.resume import Resume
from app.models.user import RefreshSession, User
from app.services.storage_service import StorageBackend, get_storage_backend

# Dummy Argon2 hash verified when email does not exist to reduce timing enumeration.
_DUMMY_PASSWORD_HASH = hash_password("DummyTimingGuard!2026")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _issue_refresh_session(
    db: Session,
    *,
    user_id: uuid.UUID,
    family_id: uuid.UUID | None = None,
    user_agent: str | None = None,
    settings: Settings,
) -> tuple[RefreshSession, str]:
    raw_token = generate_refresh_token()
    session_row = RefreshSession(
        user_id=user_id,
        family_id=family_id or uuid.uuid4(),
        token_hash=hash_refresh_token(raw_token),
        expires_at=_utcnow() + timedelta(days=settings.refresh_token_expire_days),
        user_agent=(user_agent or "")[:255] or None,
    )
    db.add(session_row)
    db.flush()
    return session_row, raw_token


def register_user(
    db: Session,
    *,
    email: str,
    full_name: str,
    password: str,
    user_agent: str | None = None,
    settings: Settings | None = None,
) -> tuple[User, str, int, str]:
    cfg = settings or get_settings()
    normalized_email = email.strip().lower()

    existing = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if existing is not None:
        raise AppError(
            status_code=409,
            code="EMAIL_ALREADY_EXISTS",
            message="An account with this email already exists.",
        )

    user = User(
        email=normalized_email,
        full_name=full_name.strip(),
        password_hash=hash_password(password),
        role="user",
        is_active=True,
        preferred_theme="light",
    )
    db.add(user)
    db.flush()

    _, raw_refresh = _issue_refresh_session(
        db, user_id=user.id, user_agent=user_agent, settings=cfg
    )
    db.commit()
    db.refresh(user)

    access_token, expires_in = create_access_token(
        user_id=user.id, role=user.role, settings=cfg
    )
    return user, access_token, expires_in, raw_refresh


def login_user(
    db: Session,
    *,
    email: str,
    password: str,
    user_agent: str | None = None,
    settings: Settings | None = None,
) -> tuple[User, str, int, str]:
    cfg = settings or get_settings()
    normalized_email = email.strip().lower()

    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if user is None:
        verify_password(password, _DUMMY_PASSWORD_HASH)
        raise AppError(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="Email or password is incorrect.",
        )

    if not verify_password(password, user.password_hash):
        raise AppError(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="Email or password is incorrect.",
        )

    if not user.is_active:
        raise AppError(
            status_code=403,
            code="ACCOUNT_DISABLED",
            message="This account is currently disabled.",
        )

    _, raw_refresh = _issue_refresh_session(
        db, user_id=user.id, user_agent=user_agent, settings=cfg
    )
    db.commit()
    db.refresh(user)

    access_token, expires_in = create_access_token(
        user_id=user.id, role=user.role, settings=cfg
    )
    return user, access_token, expires_in, raw_refresh


def rotate_refresh_token(
    db: Session,
    *,
    raw_token: str | None,
    user_agent: str | None = None,
    settings: Settings | None = None,
) -> tuple[str, int, str]:
    cfg = settings or get_settings()
    if not raw_token:
        raise AppError(
            status_code=401,
            code="REFRESH_MISSING",
            message="Refresh session is missing. Please sign in again.",
        )

    token_digest = hash_refresh_token(raw_token)
    session_row = db.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_digest)
    )
    if session_row is None:
        raise AppError(
            status_code=401,
            code="REFRESH_INVALID",
            message="Your session is invalid. Please sign in again.",
        )

    now = _utcnow()
    # Reuse detection: if an already-revoked token is presented again, revoke the entire family!
    if session_row.revoked_at is not None:
        db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.family_id == session_row.family_id,
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        db.commit()
        raise AppError(
            status_code=401,
            code="REFRESH_REVOKED",
            message="Your session has expired. Please sign in again.",
        )

    if session_row.expires_at <= now:
        session_row.revoked_at = now
        db.commit()
        raise AppError(
            status_code=401,
            code="REFRESH_EXPIRED",
            message="Your session has expired. Please sign in again.",
        )

    user = db.get(User, session_row.user_id)
    if user is None or not user.is_active:
        session_row.revoked_at = now
        db.commit()
        raise AppError(
            status_code=403,
            code="ACCOUNT_DISABLED",
            message="This account is currently disabled.",
        )

    new_row, new_raw = _issue_refresh_session(
        db,
        user_id=user.id,
        family_id=session_row.family_id,
        user_agent=user_agent,
        settings=cfg,
    )
    session_row.revoked_at = now
    session_row.replaced_by_id = new_row.id
    db.commit()

    access_token, expires_in = create_access_token(
        user_id=user.id, role=user.role, settings=cfg
    )
    return access_token, expires_in, new_raw


def revoke_refresh_token(db: Session, *, raw_token: str | None) -> uuid.UUID | None:
    if not raw_token:
        return None
    token_digest = hash_refresh_token(raw_token)
    session_row = db.scalar(
        select(RefreshSession).where(RefreshSession.token_hash == token_digest)
    )
    if session_row is None:
        return None
    if session_row.revoked_at is None:
        session_row.revoked_at = _utcnow()
        db.commit()
    return session_row.user_id


def delete_user_account(
    db: Session,
    *,
    user: User,
    password: str,
    storage: StorageBackend | None = None,
    settings: Settings | None = None,
) -> dict[str, int]:
    """Password-confirmed self-service account deletion removing DB rows and private stored files."""
    if not verify_password(password, user.password_hash):
        raise AppError(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="Password confirmation failed.",
        )

    cfg = settings or get_settings()
    store = storage or get_storage_backend(cfg)

    storage_keys = list(
        db.scalars(select(Resume.storage_key).where(Resume.user_id == user.id)).all()
    )
    # Deleting User cascades resumes, refresh_sessions, job_descriptions, analysis_results,
    # and user-owned recommendations; user_activity.user_id is SET NULL by FK constraint.
    db.delete(user)
    db.commit()

    files_deleted = 0
    file_errors = 0
    for key in storage_keys:
        try:
            store.delete(key)
            files_deleted += 1
        except Exception:
            file_errors += 1

    return {
        "storage_files_deleted": files_deleted,
        "storage_delete_errors": file_errors,
    }
