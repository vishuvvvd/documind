"""Authentication security tests."""

from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient

from documind.core.auth_tokens import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
)
from documind.core.config import Settings
from documind.core.rate_limit import LoginRateLimiter
from documind.core.security import hash_password, verify_password
from documind.main import create_app


def test_argon2_password_hash_does_not_store_plaintext() -> None:
    password = "correct-horse-battery"
    password_hash = hash_password(password)

    assert password not in password_hash
    assert verify_password(password_hash, password)
    assert not verify_password(password_hash, "wrong-password")


def test_password_requires_minimum_length() -> None:
    with pytest.raises(ValueError, match="at least 12"):
        hash_password("too-short")


def test_access_token_issuer_audience_and_subject() -> None:
    settings = Settings(
        jwt_signing_key="0123456789abcdef0123456789abcdef",
        _env_file=None,
    )
    user_id = uuid4()
    token = create_access_token(settings, user_id)

    decoded_id = decode_access_token(settings, token)

    assert decoded_id == user_id
    with pytest.raises(jwt.PyJWTError):
        jwt.decode(
            token,
            settings.jwt_signing_key.get_secret_value(),
            algorithms=["HS256"],
            issuer="wrong-issuer",
            audience=settings.jwt_audience,
        )


def test_refresh_token_is_opaque_and_only_hash_is_returned() -> None:
    token, token_hash = create_refresh_token()

    assert token
    assert len(token_hash) == 64
    assert token not in token_hash


def test_expired_access_token_is_rejected() -> None:
    settings = Settings(
        jwt_signing_key="0123456789abcdef0123456789abcdef",
        _env_file=None,
    )
    expired = jwt.encode(
        {
            "sub": str(uuid4()),
            "iss": settings.jwt_issuer,
            "aud": settings.jwt_audience,
            "iat": 0,
            "nbf": 0,
            "exp": 1,
        },
        settings.jwt_signing_key.get_secret_value(),
        algorithm="HS256",
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(settings, expired)


def test_wrong_access_token_audience_is_rejected() -> None:
    settings = Settings(
        jwt_signing_key="0123456789abcdef0123456789abcdef",
        _env_file=None,
    )
    token = jwt.encode(
        {
            "sub": str(uuid4()),
            "iss": settings.jwt_issuer,
            "aud": "another-api",
            "iat": 0,
            "nbf": 0,
            "exp": 4102444800,
        },
        settings.jwt_signing_key.get_secret_value(),
        algorithm="HS256",
    )

    with pytest.raises(jwt.InvalidAudienceError):
        decode_access_token(settings, token)


def test_cookie_mutation_rejects_unknown_origin() -> None:
    app = create_app(Settings(_env_file=None))
    client = TestClient(app)

    response = client.post(
        "/api/v1/auth/logout",
        headers={
            "Origin": "https://evil.example",
            "X-CSRF-Token": "token",
            "Cookie": "documind_csrf=token",
        },
    )

    assert response.status_code == 403
    assert response.json()["code"] == "forbidden_origin"


def test_bearer_mutation_bypasses_cookie_csrf() -> None:
    app = create_app(Settings(_env_file=None))

    @app.post("/test-bearer")
    async def test_bearer() -> dict[str, str]:
        return {"status": "ok"}

    client = TestClient(app)
    response = client.post(
        "/test-bearer",
        headers={"Authorization": "Bearer test-access-token"},
    )

    assert response.status_code == 200


def test_cors_preflight_allows_csrf_header() -> None:
    app = create_app(Settings(_env_file=None))
    client = TestClient(app)
    response = client.options(
        "/api/v1/workspaces",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,x-csrf-token,content-type",
        },
    )

    assert response.status_code == 200
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "x-csrf-token" in allowed_headers


@pytest.mark.asyncio
async def test_login_rate_limiter_blocks_after_failures() -> None:
    limiter = LoginRateLimiter(max_attempts=3, window_seconds=60)
    key = "127.0.0.1:user@example.com"

    assert not await limiter.is_limited(key)
    await limiter.record_failure(key)
    await limiter.record_failure(key)
    await limiter.record_failure(key)

    assert await limiter.is_limited(key)
    await limiter.reset(key)
    assert not await limiter.is_limited(key)
