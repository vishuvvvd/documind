"""Pydantic response schemas for document management."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class DocumentResponse(BaseModel):
    id: UUID
    workspace_id: UUID
    uploaded_by_id: UUID | None
    title: str
    original_filename: str
    mime_type: str
    size_bytes: int
    storage_provider: str
    status: str
    checksum_sha256: str | None
    processing_metadata: dict[str, object]
    error_message: str | None
    created_at: datetime | None
    updated_at: datetime | None


class DocumentStatusResponse(BaseModel):
    id: UUID
    status: str
    processing_metadata: dict[str, object]
    error_message: str | None
    updated_at: datetime | None


class DocumentPageResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    offset: int
    limit: int
