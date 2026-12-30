"""Tests for RAG message sequence allocation."""

from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from documind.ai.rag.pipeline import RAGPipeline


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("maximum", "expected"),
    [(None, 0), (0, 1), (4, 5)],
)
async def test_next_sequence_increments_existing_maximum(
    maximum: int | None,
    expected: int,
) -> None:
    session = AsyncMock()
    result = MagicMock()
    result.scalar_one.return_value = maximum
    session.execute.return_value = result
    pipeline = RAGPipeline(
        session,
        embedding_provider=AsyncMock(),
        vector_store=AsyncMock(),
        llm_provider=AsyncMock(),
    )

    assert await pipeline._next_sequence(uuid4()) == expected
