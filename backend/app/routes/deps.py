"""FastAPI authentication and role-check dependencies."""

from __future__ import annotations

from collections.abc import Callable
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Please sign in to continue.",
        )

    payload = decode_access_token(credentials.credentials)
    try:
        user_id = UUID(str(payload["sub"]))
    except ValueError as exc:
        raise AppError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Invalid authentication token subject.",
        ) from exc

    user = db.get(User, user_id)
    if user is None:
        raise AppError(
            status_code=401,
            code="UNAUTHENTICATED",
            message="Account no longer exists.",
        )
    if not user.is_active:
        raise AppError(
            status_code=403,
            code="ACCOUNT_DISABLED",
            message="This account is currently disabled.",
        )
    return user


def require_role(required_role: str) -> Callable[..., User]:
    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role != required_role:
            raise AppError(
                status_code=403,
                code="FORBIDDEN",
                message="You don't have permission to perform this action.",
            )
        return current_user

    return _checker
