"""Tests for synchronous document ingestion orchestration."""

from pathlib import Path
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from documind.ai.embeddings.base import (
    EmbeddingMetadata,
    EmbeddingResult,
)
from documind.ai.ingestion.chunkers import ChunkConfig
from documind.ai.ingestion.pipeline import IngestionOrchestrator
from documind.domain.entities import Document


def make_document(source: Path) -> Document:
    return Document(
        id=uuid4(),
        workspace_id=uuid4(),
        uploaded_by_id=uuid4(),
        title="notes",
        original_filename="notes.txt",
        mime_type="text/plain",
        size_bytes=source.stat().st_size,
        status="pending",
        storage_provider="local",
        storage_reference=str(source),
    )


@pytest.mark.asyncio
async def test_ingestion_orchestrator_runs_complete_workflow(tmp_path: Path) -> None:
    source = tmp_path / "notes.txt"
    source.write_text("A complete document paragraph.", encoding="utf-8")
    document = make_document(source)
    repository = AsyncMock()
    vector_store = AsyncMock()
    embedding_provider = AsyncMock()
    embedding_provider.embed.return_value = EmbeddingResult(
        vectors=((0.1, 0.2, 0.3),),
        metadata=EmbeddingMetadata(
            provider="mock",
            model="mock-model",
            dimensions=3,
        ),
    )

    orchestrator = IngestionOrchestrator(
        repository,
        embedding_provider=embedding_provider,
        vector_store=vector_store,
        chunk_config=ChunkConfig(chunk_size=100, overlap=20),
    )
    result = await orchestrator.process(document)

    assert result.status == "success"
    vector_store.delete_document.assert_awaited_once_with(
        workspace_id=document.workspace_id,
        document_id=document.id,
    )
    vector_store.ensure_collection.assert_awaited_once_with(3)
    vector_store.upsert.assert_awaited_once()
    embedding_provider.embed.assert_awaited_once()


@pytest.mark.asyncio
async def test_ingestion_retry_deletes_existing_vectors_before_upsert(
    tmp_path: Path,
) -> None:
    source = tmp_path / "notes.txt"
    source.write_text("Retryable document text.", encoding="utf-8")
    document = make_document(source)
    repository = AsyncMock()
    vector_store = AsyncMock()
    embedding_provider = AsyncMock()
    embedding_provider.embed.return_value = EmbeddingResult(
        vectors=((0.1, 0.2, 0.3),),
        metadata=EmbeddingMetadata(
            provider="mock",
            model="mock-model",
            dimensions=3,
        ),
    )
    orchestrator = IngestionOrchestrator(
        repository,
        embedding_provider=embedding_provider,
        vector_store=vector_store,
        chunk_config=ChunkConfig(chunk_size=100, overlap=20),
    )

    await orchestrator.process(document)
    await orchestrator.process(document)

    assert vector_store.delete_document.await_count == 2
    assert vector_store.upsert.await_count == 2


@pytest.mark.asyncio
async def test_ingestion_records_failures(tmp_path: Path) -> None:
    source = tmp_path / "notes.txt"
    source.write_text("Failure document text.", encoding="utf-8")
    document = make_document(source)
    repository = AsyncMock()
    vector_store = AsyncMock()
    embedding_provider = AsyncMock()
    embedding_provider.embed.side_effect = RuntimeError("secret-free failure")

    orchestrator = IngestionOrchestrator(
        repository,
        embedding_provider=embedding_provider,
        vector_store=vector_store,
        chunk_config=ChunkConfig(chunk_size=100, overlap=20),
    )
    result = await orchestrator.process(document)

    assert result.status == "failed"
    calls = repository.update_status.await_args_list
    assert calls[-1].kwargs["status"] == "failed"
