"""Origin and CSRF protection for cookie-authenticated mutations."""

from collections.abc import Awaitable, Callable
from hmac import compare_digest
from typing import ClassVar

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp


class CSRFMiddleware(BaseHTTPMiddleware):
    """Verify request origin and double-submit CSRF tokens for unsafe methods."""

    SAFE_METHODS: ClassVar[set[str]] = {"GET", "HEAD", "OPTIONS"}
    NO_CSRF_PATHS: ClassVar[set[str]] = {
        "/api/v1/auth/login",
        "/api/v1/auth/register",
    }

    def __init__(self, app: ASGIApp, allowed_origins: list[str]) -> None:
        super().__init__(app)
        self.allowed_origins = {origin.rstrip("/") for origin in allowed_origins}

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if request.method in self.SAFE_METHODS:
            return await call_next(request)

        origin = request.headers.get("origin")
        if origin is not None and origin.rstrip("/") not in self.allowed_origins:
            return JSONResponse(
                status_code=403,
                content={"code": "forbidden_origin", "message": "Request origin is not allowed"},
            )

        if request.url.path in self.NO_CSRF_PATHS:
            return await call_next(request)

        authorization = request.headers.get("authorization")
        if authorization and authorization.lower().startswith("bearer "):
            return await call_next(request)

        cookie_token = request.cookies.get("documind_csrf")
        header_token = request.headers.get("X-CSRF-Token")
        if not cookie_token or not header_token or not compare_digest(cookie_token, header_token):
            return JSONResponse(
                status_code=403,
                content={"code": "csrf_validation_failed", "message": "CSRF validation failed"},
            )
        return await call_next(request)
