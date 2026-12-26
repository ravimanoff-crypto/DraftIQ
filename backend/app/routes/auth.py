"""Authentication & profile endpoints (/api/v1/auth/*)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import (
    clear_refresh_cookie,
    set_refresh_cookie,
    verify_cookie_request_origin,
)
from app.models.user import User
from app.routes.deps import get_current_user, require_role
from app.schemas.auth import (
    LoginRequest,
    RefreshResponse,
    RegisterRequest,
    TokenResponse,
    UpdateProfileRequest,
    UserResponse,
)
from app.services.activity_service import record_activity
from app.services.auth_service import (
    login_user,
    register_user,
    revoke_refresh_token,
    rotate_refresh_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"register:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_register_per_minute,
            window_seconds=60,
        )

    user, access_token, expires_in, raw_refresh = register_user(
        db,
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        settings=settings,
    )
    set_refresh_cookie(response, raw_refresh, settings=settings)
    record_activity(
        db,
        action="auth.register",
        status_code=201,
        request_id=_req_id(request),
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
    )
    return TokenResponse(
        access_token=access_token,
        expires_in_seconds=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"login:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_login_ip_per_minute,
            window_seconds=60,
        )
        rate_limiter.check(
            key=f"login:email:{payload.email}",
            limit=settings.rate_limit_login_email_per_minute,
            window_seconds=60,
        )

    user, access_token, expires_in, raw_refresh = login_user(
        db,
        email=payload.email,
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        settings=settings,
    )
    set_refresh_cookie(response, raw_refresh, settings=settings)
    record_activity(
        db,
        action="auth.login",
        status_code=200,
        request_id=_req_id(request),
        user_id=user.id,
        resource_type="user",
        resource_id=user.id,
    )
    return TokenResponse(
        access_token=access_token,
        expires_in_seconds=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=RefreshResponse)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> RefreshResponse:
    settings = get_settings()
    if settings.rate_limit_enabled:
        rate_limiter.check(
            key=f"refresh:ip:{get_client_ip(request)}",
            limit=settings.rate_limit_refresh_per_minute,
            window_seconds=60,
        )
    verify_cookie_request_origin(request, settings=settings)

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    access_token, expires_in, new_refresh = rotate_refresh_token(
        db,
        raw_token=raw_cookie,
        user_agent=request.headers.get("user-agent"),
        settings=settings,
    )
    set_refresh_cookie(response, new_refresh, settings=settings)
    return RefreshResponse(access_token=access_token, expires_in_seconds=expires_in)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    settings = get_settings()
    verify_cookie_request_origin(request, settings=settings)

    raw_cookie = request.cookies.get(settings.refresh_cookie_name)
    user_id = revoke_refresh_token(db, raw_token=raw_cookie)
    record_activity(
        db,
        action="auth.logout",
        status_code=204,
        request_id=_req_id(request),
        user_id=user_id,
    )
    resp = Response(status_code=status.HTTP_204_NO_CONTENT)
    clear_refresh_cookie(resp, settings=settings)
    return resp


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.preferred_theme is not None:
        current_user.preferred_theme = payload.preferred_theme
    db.commit()
    db.refresh(current_user)
    record_activity(
        db,
        action="auth.update_profile",
        status_code=200,
        request_id=_req_id(request),
        user_id=current_user.id,
        resource_type="user",
        resource_id=current_user.id,
    )
    return UserResponse.model_validate(current_user)


@router.get("/admin/ping")
def admin_ping(admin_user: User = Depends(require_role("admin"))) -> dict:
    return {"status": "ok", "role": admin_user.role}
