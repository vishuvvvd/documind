"""OpenAI-compatible HTTP embedding provider."""

import asyncio
from collections.abc import Sequence

import httpx

from documind.ai.embeddings.base import (
    EmbeddingMetadata,
    EmbeddingProviderError,
    EmbeddingResult,
)


class OpenAIEmbeddingProvider:
    def __init__(
        self,
        *,
        api_key: str,
        model: str = "text-embedding-3-small",
        dimensions: int = 1536,
        batch_size: int = 64,
        timeout_seconds: float = 30.0,
        max_retries: int = 3,
        base_url: str = "https://api.openai.com/v1",
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not api_key:
            raise ValueError("OpenAI API key is required")
        if dimensions < 1:
            raise ValueError("Embedding dimensions must be positive")
        if batch_size < 1:
            raise ValueError("Embedding batch size must be positive")
        if max_retries < 0:
            raise ValueError("Embedding retry count cannot be negative")

        self._api_key = api_key
        self._model = model
        self._dimensions = dimensions
        self._batch_size = batch_size
        self._max_retries = max_retries
        self._base_url = base_url.rstrip("/")
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(timeout_seconds),
        )
        self._owns_client = client is None

    @property
    def metadata(self) -> EmbeddingMetadata:
        return EmbeddingMetadata(
            provider="openai",
            model=self._model,
            dimensions=self._dimensions,
        )

    async def close(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def embed(self, texts: Sequence[str]) -> EmbeddingResult:
        if not texts:
            return EmbeddingResult(vectors=(), metadata=self.metadata)

        vectors: list[tuple[float, ...]] = []
        for start in range(0, len(texts), self._batch_size):
            batch = texts[start : start + self._batch_size]
            batch_vectors = await self._embed_batch(batch)
            vectors.extend(batch_vectors)

        if len(vectors) != len(texts):
            raise EmbeddingProviderError(
                "Embedding provider returned an unexpected number of vectors"
            )
        for vector in vectors:
            if len(vector) != self._dimensions:
                raise EmbeddingProviderError(
                    "Embedding provider returned an unexpected vector dimension"
                )
        return EmbeddingResult(vectors=tuple(vectors), metadata=self.metadata)

    async def _embed_batch(self, texts: Sequence[str]) -> tuple[tuple[float, ...], ...]:
        payload = {
            "model": self._model,
            "input": list(texts),
            "dimensions": self._dimensions,
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        for attempt in range(self._max_retries + 1):
            try:
                response = await self._client.post(
                    f"{self._base_url}/embeddings",
                    headers=headers,
                    json=payload,
                )
            except httpx.TimeoutException as exc:
                if attempt >= self._max_retries:
                    raise EmbeddingProviderError("Embedding request timed out") from exc
            except httpx.TransportError as exc:
                if attempt >= self._max_retries:
                    raise EmbeddingProviderError(
                        "Embedding transport request failed"
                    ) from exc
            else:
                if response.status_code == 429 or 500 <= response.status_code < 600:
                    if attempt >= self._max_retries:
                        raise EmbeddingProviderError(
                            "Embedding provider was unavailable after retries",
                            status_code=response.status_code,
                        )
                elif response.status_code >= 400:
                    raise EmbeddingProviderError(
                        "Embedding provider rejected the request",
                        status_code=response.status_code,
                    )
                else:
                    try:
                        data = response.json()
                        items = sorted(
                            data["data"],
                            key=lambda item: int(item["index"]),
                        )
                        return tuple(
                            tuple(float(value) for value in item["embedding"])
                            for item in items
                        )
                    except (KeyError, TypeError, ValueError) as exc:
                        raise EmbeddingProviderError(
                            "Embedding provider returned an invalid response"
                        ) from exc

            await asyncio.sleep(min(2**attempt, 8))

        raise EmbeddingProviderError("Embedding request exhausted retries")
