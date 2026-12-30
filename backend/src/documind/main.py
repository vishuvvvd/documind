"""FastAPI application entrypoint."""

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from documind.api.router import api_router
from documind.api.middleware.error_handlers import (
    handle_application_error,
    handle_http_error,
    handle_unexpected_error,
    handle_validation_error,
)
from documind.api.middleware.request_id import RequestIDMiddleware
from documind.api.middleware.csrf import CSRFMiddleware
from documind.core.config import Settings, get_settings
from documind.core.exceptions import DocuMindError
from documind.core.lifespan import lifespan
from documind.core.logging import configure_logging


OPENAPI_TAGS = [
    {"name": "health", "description": "Application health and readiness probes"},
]


def create_app(config: Settings | None = None) -> FastAPI:
    """Create and configure a FastAPI application instance."""

    settings = config or get_settings()
    configure_logging(settings)
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="DocuMind document intelligence and RAG API",
        openapi_tags=OPENAPI_TAGS,
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    application.add_middleware(CSRFMiddleware, allowed_origins=settings.cors_origins)
    application.add_middleware(RequestIDMiddleware)

    application.add_exception_handler(DocuMindError, handle_application_error)
    application.add_exception_handler(StarletteHTTPException, handle_http_error)
    application.add_exception_handler(RequestValidationError, handle_validation_error)
    application.add_exception_handler(Exception, handle_unexpected_error)

    application.include_router(api_router, prefix="/api")
    application.state.settings = settings
    return application


app = create_app()
