"""FastAPI application entrypoint."""

import time
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address
from starlette.exceptions import HTTPException as StarletteHTTPException

from documind.api.middleware.csrf import CSRFMiddleware
from documind.api.middleware.error_handlers import (
    handle_application_error,
    handle_http_error,
    handle_unexpected_error,
    handle_validation_error,
)
from documind.api.middleware.request_id import RequestIDMiddleware
from documind.api.router import api_router
from documind.core.config import Settings, get_settings
from documind.core.exceptions import DocuMindError
from documind.core.lifespan import lifespan
from documind.core.logging import configure_logging
from documind.observability.metrics import (
    HTTP_ACTIVE_REQUESTS,
    HTTP_REQUEST_DURATION,
    HTTP_REQUESTS,
)
from documind.observability.tracing import configure_tracing

OPENAPI_TAGS = [
    {"name": "health", "description": "Application health and readiness probes"},
]


def create_app(config: Settings | None = None) -> FastAPI:
    """Create and configure a FastAPI application instance."""

    settings = config or get_settings()
    configure_logging(settings)
    configure_tracing(settings)
    limiter = Limiter(
        key_func=get_remote_address,
        default_limits=[settings.rate_limit_general],
    )
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="DocuMind document intelligence and RAG API",
        openapi_tags=OPENAPI_TAGS,
        lifespan=lifespan,
    )

    @application.middleware("http")
    async def record_http_metrics(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        start = time.perf_counter()
        HTTP_ACTIVE_REQUESTS.inc()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers.setdefault("X-Content-Type-Options", "nosniff")
            response.headers.setdefault("X-Frame-Options", "DENY")
            response.headers.setdefault("Referrer-Policy", "no-referrer")
            return response
        finally:
            duration = time.perf_counter() - start
            route = getattr(request.scope.get("route"), "path", "/unmatched")
            if route != "/metrics":
                HTTP_REQUESTS.labels(
                    request.method,
                    route,
                    str(status_code),
                ).inc()
                HTTP_REQUEST_DURATION.labels(
                    request.method,
                    route,
                    str(status_code),
                ).observe(duration)
            HTTP_ACTIVE_REQUESTS.dec()

    application.state.limiter = limiter
    application.add_middleware(SlowAPIMiddleware)
    application.add_exception_handler(
        RateLimitExceeded,
        _rate_limit_exceeded_handler,  # type: ignore[arg-type]
    )
    FastAPIInstrumentor.instrument_app(
        application,
        tracer_provider=configure_tracing(settings),
    )

    if settings.metrics_enabled:

        @application.get("/metrics", include_in_schema=False)
        async def metrics() -> Response:
            return Response(
                content=generate_latest(),
                media_type=CONTENT_TYPE_LATEST,
            )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "X-CSRF-Token",
            "X-Request-ID",
            "traceparent",
            "tracestate",
        ],
        expose_headers=["X-Request-ID"],
    )
    application.add_middleware(CSRFMiddleware, allowed_origins=settings.cors_origins)
    application.add_middleware(RequestIDMiddleware)

    application.add_exception_handler(
        DocuMindError,
        handle_application_error,  # type: ignore[arg-type]
    )
    application.add_exception_handler(
        StarletteHTTPException,
        handle_http_error,  # type: ignore[arg-type]
    )
    application.add_exception_handler(
        RequestValidationError,
        handle_validation_error,  # type: ignore[arg-type]
    )
    application.add_exception_handler(Exception, handle_unexpected_error)

    application.include_router(api_router, prefix="/api")
    application.state.settings = settings
    return application


app = create_app()
