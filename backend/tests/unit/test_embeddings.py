"""Mocked unit tests for the embedding provider layer."""

import json

import httpx
import pytest

from documind.ai.embeddings.openai import (
    EmbeddingProviderError,
    OpenAIEmbeddingProvider,
)


def mock_transport(
    responses: list[int],
    *,
    dimensions: int = 3,
) -> httpx.MockTransport:
    call_count = 0

    async def handler(request: httpx.Request) -> httpx.Response:
        nonlocal call_count
        status = responses[min(call_count, len(responses) - 1)]
        call_count += 1
        if status >= 400:
            return httpx.Response(status, json={"error": {"message": "mock failure"}})

        payload = json.loads(request.content)
        vectors = [
            {"index": index, "embedding": [float(index), 0.25, 0.5][:dimensions]}
            for index in range(len(payload["input"]))
        ]
        return httpx.Response(
            200,
            json={"data": list(reversed(vectors)), "model": payload["model"]},
        )

    return httpx.MockTransport(handler)


@pytest.mark.asyncio
async def test_openai_embedding_batches_and_records_metadata() -> None:
    transport = mock_transport([200], dimensions=3)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenAIEmbeddingProvider(
            api_key="test-api-key",
            model="text-embedding-3-small",
            dimensions=3,
            batch_size=2,
            max_retries=0,
            client=client,
        )
        result = await provider.embed(["one", "two", "three"])

    assert len(result.vectors) == 3
    assert all(len(vector) == 3 for vector in result.vectors)
    assert result.metadata.provider == "openai"
    assert result.metadata.model == "text-embedding-3-small"
    assert result.metadata.dimensions == 3


@pytest.mark.asyncio
async def test_openai_embedding_retries_rate_limit(monkeypatch) -> None:
    monkeypatch.setattr(
        "documind.ai.embeddings.openai.asyncio.sleep",
        __import__("asyncio").sleep,
    )
    transport = mock_transport([429, 200], dimensions=3)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenAIEmbeddingProvider(
            api_key="test-api-key",
            dimensions=3,
            batch_size=2,
            max_retries=1,
            client=client,
        )
        result = await provider.embed(["retry"])

    assert len(result.vectors) == 1


@pytest.mark.asyncio
async def test_openai_embedding_rejects_wrong_dimensions() -> None:
    transport = mock_transport([200], dimensions=2)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenAIEmbeddingProvider(
            api_key="test-api-key",
            dimensions=3,
            max_retries=0,
            client=client,
        )
        with pytest.raises(EmbeddingProviderError, match="dimension"):
            await provider.embed(["wrong size"])


@pytest.mark.asyncio
async def test_empty_embedding_batch_does_not_call_provider() -> None:
    transport = mock_transport([200], dimensions=3)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenAIEmbeddingProvider(
            api_key="test-api-key",
            dimensions=3,
            max_retries=0,
            client=client,
        )
        result = await provider.embed([])

    assert result.vectors == ()


@pytest.mark.asyncio
async def test_openai_embedding_rejection_includes_status_without_response_body() -> None:
    transport = mock_transport([401], dimensions=3)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenAIEmbeddingProvider(
            api_key="test-api-key",
            dimensions=3,
            max_retries=0,
            client=client,
        )
        with pytest.raises(EmbeddingProviderError) as error:
            await provider.embed(["question"])

    assert error.value.status_code == 401
    assert str(error.value) == "Embedding provider rejected the request"
