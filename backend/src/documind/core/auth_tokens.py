"""JWT and opaque refresh-token helpers."""

from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID

import jwt

from documind.core.config import Settings


def create_access_token(settings: Settings, user_id: UUID) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "iat": now,
        "nbf": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(
        payload,
        settings.jwt_signing_key.get_secret_value(),
        algorithm="HS256",
    )


def decode_access_token(settings: Settings, token: str) -> UUID:
    payload = jwt.decode(
        token,
        settings.jwt_signing_key.get_secret_value(),
        algorithms=["HS256"],
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
        options={"require": ["sub", "iss", "aud", "iat", "nbf", "exp"]},
    )
    return UUID(str(payload["sub"]))


def create_refresh_token() -> tuple[str, str]:
    """Return (opaque token sent to the client, SHA-256 hash stored by the server)."""

    token = token_urlsafe(48)
    return token, sha256(token.encode("ascii")).hexdigest()
