"""Document upload validation tests."""

from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from documind.core.exceptions import (
    ForbiddenError,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
)
from documind.modules.documents.service import DocumentService


def _service(max_bytes: int = 25 * 1024 * 1024) -> tuple[DocumentService, AsyncMock, AsyncMock]:
    document_repository = AsyncMock()
    workspace_repository = AsyncMock()
    storage = AsyncMock()
    service = DocumentService(
        document_repository,
        workspace_repository,
        storage,
        max_upload_bytes=max_bytes,
    )
    return service, document_repository, storage


@pytest.mark.asyncio
async def test_document_upload_rejects_invalid_pdf_signature() -> None:
    service, _, storage = _service()
    workspace_id = uuid4()
    user_id = uuid4()
    service._workspaces.is_member.return_value = True

    with pytest.raises(UnsupportedMediaTypeError):
        await service.upload(
            workspace_id=workspace_id,
            uploaded_by_id=user_id,
            filename="report.pdf",
            mime_type="application/pdf",
            content=b"not a pdf",
        )

    storage.save.assert_not_awaited()


@pytest.mark.asyncio
async def test_document_upload_rejects_oversized_file() -> None:
    service, _, storage = _service(max_bytes=10)
    workspace_id = uuid4()
    user_id = uuid4()
    service._workspaces.is_member.return_value = True

    with pytest.raises(PayloadTooLargeError):
        await service.upload(
            workspace_id=workspace_id,
            uploaded_by_id=user_id,
            filename="report.txt",
            mime_type="text/plain",
            content=b"012345678901",
        )

    storage.save.assert_not_awaited()


@pytest.mark.asyncio
async def test_document_upload_rejects_path_traversal_filename() -> None:
    service, _, storage = _service()
    workspace_id = uuid4()
    user_id = uuid4()
    service._workspaces.is_member.return_value = True

    with pytest.raises(UnsupportedMediaTypeError):
        await service.upload(
            workspace_id=workspace_id,
            uploaded_by_id=user_id,
            filename="../report.txt",
            mime_type="text/plain",
            content=b"safe text",
        )

    storage.save.assert_not_awaited()


@pytest.mark.asyncio
async def test_document_upload_rejects_unauthorized_workspace() -> None:
    service, _, storage = _service()
    workspace_id = uuid4()
    user_id = uuid4()
    service._workspaces.is_member.return_value = False

    with pytest.raises(ForbiddenError):
        await service.upload(
            workspace_id=workspace_id,
            uploaded_by_id=user_id,
            filename="report.txt",
            mime_type="text/plain",
            content=b"safe text",
        )

    storage.save.assert_not_awaited()
