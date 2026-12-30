"""Tests for repository pagination, domain mapping and transaction behavior."""

from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from documind.domain.entities import Document
from documind.infrastructure.repositories.sqlalchemy import (
    SQLAlchemyDocumentRepository,
)
from documind.infrastructure.repositories.unit_of_work import AsyncUnitOfWork


@pytest.mark.asyncio
async def test_document_repository_get_scopes_query_by_workspace() -> None:
    session = AsyncMock(spec=AsyncSession)
    result = MagicMock()
    result.scalar_one_or_none.return_value = None
    session.execute.return_value = result
    repository = SQLAlchemyDocumentRepository(session)
    workspace_id = uuid4()
    document_id = uuid4()

    found = await repository.get(workspace_id, document_id)

    assert found is None
    statement = session.execute.await_args.args[0]
    sql = str(statement.compile(compile_kwargs={"literal_binds": True}))
    assert "documents.workspace_id" in sql
    assert "documents.id" in sql


def test_document_entity_requires_storage_reference() -> None:
    with pytest.raises(ValueError, match="storage reference"):
        Document(
            id=uuid4(),
            workspace_id=uuid4(),
            uploaded_by_id=None,
            title="Guide",
            original_filename="guide.pdf",
            mime_type="application/pdf",
            size_bytes=10,
            storage_provider="local",
            storage_reference=" ",
            status="pending",
        )


@pytest.mark.asyncio
async def test_unit_of_work_commits_on_success() -> None:
    session = AsyncMock(spec=AsyncSession)

    def factory() -> AsyncSession:
        return session

    async with AsyncUnitOfWork(factory):
        pass

    session.commit.assert_awaited_once()
    session.close.assert_awaited_once()
    session.rollback.assert_not_awaited()


@pytest.mark.asyncio
async def test_unit_of_work_rolls_back_on_error() -> None:
    session = AsyncMock(spec=AsyncSession)

    def factory() -> AsyncSession:
        return session

    with pytest.raises(RuntimeError):
        async with AsyncUnitOfWork(factory):
            raise RuntimeError("operation failed")

    session.rollback.assert_awaited_once()
    session.close.assert_awaited_once()
    session.commit.assert_not_awaited()
