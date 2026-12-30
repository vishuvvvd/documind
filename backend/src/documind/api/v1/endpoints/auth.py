"""Authentication API endpoints."""

from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from documind.api.dependencies.auth import get_current_user
from documind.core.auth_tokens import create_access_token, create_refresh_token
from documind.core.config import Settings, get_settings
from documind.core.exceptions import ConflictError, UnauthorizedError
from documind.core.rate_limit import LoginRateLimiter
from documind.core.security import hash_password, verify_password
from documind.infrastructure.database.models.refresh_token import RefreshToken
from documind.infrastructure.database.models.user import User
from documind.infrastructure.database.session import get_db_session

router = APIRouter(prefix="/auth", tags=["authentication"])
login_limiter = LoginRateLimiter()


class RegisterRequest(BaseModel):
    email: EmailStr
    display_name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=12, max_length=1024)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=1024)


class AuthResponse(BaseModel):
    user_id: UUID
    email: str


def _set_auth_cookies(
    response: Response,
    settings: Settings,
    access_token: str,
    refresh_token: str,
) -> None:
    secure = bool(settings.auth_cookie_secure)
    samesite: Literal["lax", "strict", "none"] = settings.auth_cookie_samesite
    response.set_cookie(
        settings.access_cookie_name,
        access_token,
        httponly=True,
        secure=secure,
        samesite=samesite,
        max_age=settings.access_token_minutes * 60,
    )
    response.set_cookie(
        settings.refresh_cookie_name,
        refresh_token,
        httponly=True,
        secure=secure,
        samesite=samesite,
        max_age=settings.refresh_token_days * 86400,
    )
    csrf_token = token_urlsafe(32)
    response.set_cookie(
        settings.csrf_cookie_name,
        csrf_token,
        httponly=False,
        secure=secure,
        samesite=samesite,
        max_age=settings.refresh_token_days * 86400,
    )


def _clear_auth_cookies(response: Response, settings: Settings) -> None:
    for name in (
        settings.access_cookie_name,
        settings.refresh_cookie_name,
        settings.csrf_cookie_name,
    ):
        response.delete_cookie(name)


@router.post("/register", status_code=201)
async def register(
    payload: RegisterRequest,
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> AuthResponse:
    email = str(payload.email).strip().lower()
    existing = (
        await session.execute(select(User.id).where(User.email == email))
    ).scalar_one_or_none()
    if existing is not None:
        raise ConflictError("An account with this email already exists")

    user = User(
        email=email,
        display_name=payload.display_name,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    session.add(user)
    try:
        await session.flush()
    except IntegrityError as exc:
        raise ConflictError("An account with this email already exists") from exc
    return AuthResponse(user_id=user.id, email=user.email)


@router.post("/login")
async def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> AuthResponse:
    settings = get_settings()
    client = request.client.host if request.client else "unknown"
    key = f"{client}:{str(payload.email).lower()}"
    if await login_limiter.is_limited(key):
        raise UnauthorizedError("Too many login attempts")

    email = str(payload.email).strip().lower()
    user = (
        await session.execute(select(User).where(User.email == email))
    ).scalar_one_or_none()
    if (
        user is None
        or not user.is_active
        or user.password_hash is None
        or not verify_password(user.password_hash, payload.password)
    ):
        await login_limiter.record_failure(key)
        raise UnauthorizedError("Invalid email or password")

    await login_limiter.reset(key)
    opaque, token_hash = create_refresh_token()
    refresh = RefreshToken(
        user_id=user.id,
        token_hash=token_hash,
        family_id=uuid4(),
        expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days),
    )
    session.add(refresh)
    await session.flush()

    access = create_access_token(settings, user.id)
    _set_auth_cookies(response, settings, access, opaque)
    return AuthResponse(user_id=user.id, email=user.email)


@router.post("/refresh")
async def refresh(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> AuthResponse:
    settings = get_settings()
    opaque = request.cookies.get(settings.refresh_cookie_name)
    if not opaque:
        raise UnauthorizedError()

    token_hash = sha256(opaque.encode("ascii")).hexdigest()
    refresh = (
        await session.execute(
            select(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if refresh is None:
        raise UnauthorizedError()
    if refresh.revoked_at is not None:
        await session.execute(
            update(RefreshToken)
            .where(RefreshToken.family_id == refresh.family_id)
            .values(revoked_at=datetime.now(UTC))
        )
        raise UnauthorizedError("Refresh token reuse detected")
    if refresh.expires_at <= datetime.now(UTC):
        raise UnauthorizedError("Refresh token expired")

    refresh.revoked_at = datetime.now(UTC)
    replacement_opaque, replacement_hash = create_refresh_token()
    replacement = RefreshToken(
        user_id=refresh.user_id,
        token_hash=replacement_hash,
        family_id=refresh.family_id,
        expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days),
    )
    session.add(replacement)
    await session.flush()
    refresh.replaced_by_id = replacement.id

    user = await session.get(User, refresh.user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError()

    access = create_access_token(settings, user.id)
    _set_auth_cookies(response, settings, access, replacement_opaque)
    return AuthResponse(user_id=user.id, email=user.email)


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> dict[str, str]:
    settings = get_settings()
    opaque = request.cookies.get(settings.refresh_cookie_name)
    if opaque:
        token_hash = sha256(opaque.encode("ascii")).hexdigest()
        refresh = (
            await session.execute(
                select(RefreshToken)
                .where(RefreshToken.token_hash == token_hash)
                .with_for_update()
            )
        ).scalar_one_or_none()
        if refresh is not None:
            await session.execute(
                update(RefreshToken)
                .where(RefreshToken.family_id == refresh.family_id)
                .values(revoked_at=datetime.now(UTC))
            )
    _clear_auth_cookies(response, settings)
    return {"status": "logged_out"}


@router.get("/me")
async def me(user: User = Depends(get_current_user)) -> AuthResponse:  # noqa: B008
    return AuthResponse(user_id=user.id, email=user.email)
