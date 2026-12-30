"""Integration tests for the Qdrant adapter using an in-memory test instance."""

from uuid import uuid4

import pytest
from qdrant_client import AsyncQdrantClient

from documind.infrastructure.vector_store.base import VectorRecord, VectorStoreError
from documind.infrastructure.vector_store.qdrant import QdrantVectorStore


@pytest.mark.asyncio
async def test_search_creates_missing_collection() -> None:
    client = AsyncQdrantClient(location=":memory:")
    store = QdrantVectorStore(
        url="http://localhost:6333",
        collection_name="test-missing-collection",
        dimensions=3,
        max_retries=0,
        client=client,
    )

    results = await store.search(
        workspace_id=uuid4(),
        vector=(1.0, 0.0, 0.0),
    )

    assert results == ()
    assert await client.collection_exists("test-missing-collection")
    await store.close()


@pytest.mark.asyncio
async def test_qdrant_upsert_search_and_workspace_filter() -> None:
    client = AsyncQdrantClient(location=":memory:")
    workspace_a = uuid4()
    workspace_b = uuid4()
    document_id = uuid4()
    store = QdrantVectorStore(
        url="http://localhost:6333",
        collection_name="test-documents",
        dimensions=3,
        max_retries=0,
        client=client,
    )

    await store.ensure_collection(3)
    await store.upsert(
        (
            VectorRecord(
                chunk_id="chunk-a",
                document_id=document_id,
                workspace_id=workspace_a,
                page_numbers=(1, 2),
                vector=(1.0, 0.0, 0.0),
                text="workspace alpha",
                chunk_order=0,
                char_count=15,
                token_count=2,
                provider="openai",
                model="text-embedding-3-small",
            ),
            VectorRecord(
                chunk_id="chunk-b",
                document_id=uuid4(),
                workspace_id=workspace_b,
                page_numbers=(3,),
                vector=(0.9, 0.1, 0.0),
                text="workspace beta",
                chunk_order=0,
                char_count=14,
                token_count=2,
            ),
        )
    )

    results = await store.search(
        workspace_id=workspace_a,
        vector=(1.0, 0.0, 0.0),
        limit=10,
    )

    assert len(results) == 1
    assert results[0].workspace_id == workspace_a
    assert results[0].document_id == document_id
    assert results[0].page_numbers == (1, 2)
    assert results[0].page_number == 1
    assert results[0].payload["chunk_id"] == "chunk-a"

    await store.delete_document(
        workspace_id=workspace_a,
        document_id=document_id,
    )
    remaining = await store.search(
        workspace_id=workspace_a,
        vector=(1.0, 0.0, 0.0),
        limit=10,
    )
    assert remaining == ()
    await store.close()


@pytest.mark.asyncio
async def test_qdrant_rejects_wrong_vector_dimension() -> None:
    client = AsyncQdrantClient(location=":memory:")
    store = QdrantVectorStore(
        url="http://localhost:6333",
        collection_name="test-dimensions",
        dimensions=3,
        max_retries=0,
        client=client,
    )

    with pytest.raises(VectorStoreError, match="dimension"):
        await store.upsert(
            (
                VectorRecord(
                    chunk_id="wrong-size",
                    document_id=uuid4(),
                    workspace_id=uuid4(),
                    page_numbers=(1,),
                    vector=(1.0, 0.0),
                    text="wrong",
                    chunk_order=0,
                    char_count=5,
                    token_count=1,
                ),
            )
        )
    await store.close()
