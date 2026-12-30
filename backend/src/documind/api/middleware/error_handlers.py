"""Centralized FastAPI exception handlers."""

import structlog
from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from documind.core.exceptions import APIErrorResponse, DocuMindError

logger = structlog.get_logger(__name__)


def _request_id(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


async def handle_application_error(
    request: Request,
    exc: DocuMindError,
) -> JSONResponse:
    response = APIErrorResponse(
        code=exc.code,
        message=exc.message,
        request_id=_request_id(request),
        details=getattr(exc, "details", None),
    )
    return JSONResponse(status_code=exc.status_code, content=response.model_dump(exclude_none=True))


async def handle_http_error(
    request: Request,
    exc: HTTPException,
) -> JSONResponse:
    code = "http_error"
    if exc.status_code == 404:
        code = "not_found"
    elif exc.status_code == 401:
        code = "unauthorized"
    elif exc.status_code == 403:
        code = "forbidden"

    response = APIErrorResponse(
        code=code,
        message=str(exc.detail),
        request_id=_request_id(request),
    )
    return JSONResponse(status_code=exc.status_code, content=response.model_dump(exclude_none=True))


async def handle_validation_error(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    errors = exc.errors()
    response = APIErrorResponse(
        code="validation_error",
        message="Invalid request",
        request_id=_request_id(request),
        details={"errors": errors},
    )
    return JSONResponse(status_code=422, content=response.model_dump(exclude_none=True))


async def handle_unexpected_error(
    request: Request,
    _exc: Exception,
) -> JSONResponse:
    logger.error(
        "unexpected_exception",
        request_id=_request_id(request),
    )
    response = APIErrorResponse(
        code="internal_error",
        message="An unexpected error occurred",
        request_id=_request_id(request),
    )
    return JSONResponse(status_code=500, content=response.model_dump(exclude_none=True))
