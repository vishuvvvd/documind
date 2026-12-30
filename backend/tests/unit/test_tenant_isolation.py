"""Tests for workspace tenant isolation."""

from uuid import uuid4

import pytest
from qdrant_client import AsyncQdrantClient

from documind.infrastructure.vector_store.base import VectorRecord
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore


@pytest.mark.asyncio
async def test_search_cannot_cross_workspace_tenant() -> None:
    client = AsyncQdrantClient(location=":memory:")
    store = QdrantVectorStore(
        url="http://localhost:6333",
        collection_name="tenant-isolation",
        dimensions=3,
        max_retries=0,
        client=client,
    )
    owner_workspace = uuid4()
    other_workspace = uuid4()
    await store.ensure_collection(3)
    await store.upsert(
        (
            VectorRecord(
                chunk_id="tenant-private",
                document_id=uuid4(),
                workspace_id=owner_workspace,
                page_numbers=(1,),
                vector=(1.0, 0.0, 0.0),
                text="tenant private",
                chunk_order=0,
                char_count=14,
                token_count=2,
            ),
        )
    )

    results = await store.search(
        workspace_id=other_workspace,
        vector=(1.0, 0.0, 0.0),
        limit=10,
    )

    assert results == ()
    await store.close()
