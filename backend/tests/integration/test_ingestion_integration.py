"""Integration coverage for synchronous ingestion with in-memory Qdrant."""

from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from qdrant_client import AsyncQdrantClient

from documind.ai.embeddings.base import (
    EmbeddingMetadata,
    EmbeddingResult,
)
from documind.ai.ingestion.chunkers import ChunkConfig
from documind.ai.ingestion.pipeline import IngestionOrchestrator
from documind.domain.entities import Document
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore


@pytest.mark.asyncio
async def test_synchronous_ingestion_upserts_workspace_vectors(tmp_path) -> None:
    source = tmp_path / "integration.txt"
    source.write_text("Integration document text for retrieval.", encoding="utf-8")
    workspace_id = uuid4()
    document = Document(
        id=uuid4(),
        workspace_id=workspace_id,
        uploaded_by_id=uuid4(),
        title="integration",
        original_filename="integration.txt",
        mime_type="text/plain",
        size_bytes=source.stat().st_size,
        status="pending",
        storage_provider="local",
        storage_reference=str(source),
    )

    repository = AsyncMock()
    embedding = AsyncMock()
    embedding.embed.return_value = EmbeddingResult(
        vectors=((1.0, 0.0, 0.0),),
        metadata=EmbeddingMetadata(
            provider="mock",
            model="mock-model",
            dimensions=3,
        ),
    )
    client = AsyncQdrantClient(location=":memory:")
    vectors = QdrantVectorStore(
        url="http://localhost:6333",
        collection_name="integration-ingestion",
        dimensions=3,
        max_retries=0,
        client=client,
    )
    orchestrator = IngestionOrchestrator(
        repository,
        embedding_provider=embedding,
        vector_store=vectors,
        chunk_config=ChunkConfig(chunk_size=100, overlap=20),
    )

    result = await orchestrator.process(document)
    results = await vectors.search(
        workspace_id=workspace_id,
        vector=(1.0, 0.0, 0.0),
        limit=10,
    )

    assert result.status == "success"
    assert len(results) == 1
    assert results[0].workspace_id == workspace_id
    assert results[0].document_id == document.id
    await vectors.close()
