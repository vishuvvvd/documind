"""Application exception types and HTTP exception helpers."""

from pydantic import BaseModel


class APIErrorResponse(BaseModel):
    """Standard response returned by API exception handlers."""

    code: str
    message: str
    request_id: str | None = None
    details: dict[str, object] | None = None


class DocuMindError(Exception):
    """Base exception for application-level failures."""

    def __init__(self, message: str, *, code: str = "internal_error") -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = 400


class NotFoundError(DocuMindError):
    def __init__(self, message: str = "Resource not found", code: str = "not_found") -> None:
        super().__init__(message, code=code)
        self.status_code = 404


class UnauthorizedError(DocuMindError):
    def __init__(
        self,
        message: str = "Authentication required",
        code: str = "unauthorized",
    ) -> None:
        super().__init__(message, code=code)
        self.status_code = 401


class ForbiddenError(DocuMindError):
    def __init__(self, message: str = "Access forbidden", code: str = "forbidden") -> None:
        super().__init__(message, code=code)
        self.status_code = 403


class ConflictError(DocuMindError):
    def __init__(self, message: str = "Resource conflict", code: str = "conflict") -> None:
        super().__init__(message, code=code)
        self.status_code = 409


class PayloadTooLargeError(DocuMindError):
    def __init__(self, message: str = "Upload exceeds size limit") -> None:
        super().__init__(message, code="payload_too_large")
        self.status_code = 413


class UnsupportedMediaTypeError(DocuMindError):
    def __init__(self, message: str = "Unsupported file type") -> None:
        super().__init__(message, code="unsupported_media_type")
        self.status_code = 415


class ValidationError(DocuMindError):
    def __init__(
        self,
        message: str = "Invalid request",
        *,
        details: dict[str, object] | None = None,
    ) -> None:
        super().__init__(message, code="validation_error")
        self.status_code = 422
        self.details = details
