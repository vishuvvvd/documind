"""Qdrant vector-store implementation."""

import asyncio
from collections.abc import Awaitable, Callable
from typing import TypeVar
from uuid import NAMESPACE_URL, UUID, uuid5

import httpx
from qdrant_client import AsyncQdrantClient, models
from qdrant_client.http.exceptions import (
    ResponseHandlingException,
    UnexpectedResponse,
)

from documind.infrastructure.vector_store.base import (
    VectorRecord,
    VectorSearchResult,
    VectorStoreError,
)

T = TypeVar("T")


class QdrantVectorStore:
    def __init__(
        self,
        *,
        url: str,
        collection_name: str,
        dimensions: int,
        api_key: str | None = None,
        timeout_seconds: float = 30.0,
        max_retries: int = 3,
        client: AsyncQdrantClient | None = None,
    ) -> None:
        if dimensions < 1:
            raise ValueError("Vector dimensions must be positive")
        if max_retries < 0:
            raise ValueError("Vector-store retry count cannot be negative")

        self._collection_name = collection_name
        self._dimensions = dimensions
        self._timeout_seconds = timeout_seconds
        self._max_retries = max_retries
        self._client = client or AsyncQdrantClient(
            url=url,
            api_key=api_key,
            timeout=max(1, int(timeout_seconds)),
        )

    async def close(self) -> None:
        await self._client.close()

    async def ensure_collection(self, dimensions: int) -> None:
        if dimensions != self._dimensions:
            raise ValueError("Requested dimensions differ from configured dimensions")

        async def operation() -> None:
            exists = await self._client.collection_exists(self._collection_name)
            if not exists:
                await self._client.create_collection(
                    collection_name=self._collection_name,
                    vectors_config=models.VectorParams(
                        size=dimensions,
                        distance=models.Distance.COSINE,
                    ),
                )
                return

            collection = await self._client.get_collection(self._collection_name)
            vector_config = collection.config.params.vectors
            size = (
                vector_config.size
                if isinstance(vector_config, models.VectorParams)
                else None
            )
            if size is not None and size != dimensions:
                raise VectorStoreError(
                    "Vector collection dimension does not match configured dimensions"
                )

        await self._retry(operation)

    async def upsert(self, records: tuple[VectorRecord, ...]) -> None:
        if not records:
            return

        points: list[models.PointStruct] = []
        for record in records:
            if len(record.vector) != self._dimensions:
                raise VectorStoreError(
                    "Vector dimension does not match the configured collection"
                )
            page_number = record.page_numbers[0] if record.page_numbers else None
            payload: dict[str, object] = {
                "document_id": str(record.document_id),
                "workspace_id": str(record.workspace_id),
                "chunk_id": record.chunk_id,
                "page_numbers": list(record.page_numbers),
                "page_number": page_number,
                "text": record.text,
                "chunk_order": record.chunk_order,
                "char_count": record.char_count,
                "token_count": record.token_count,
                "heading_context": record.heading_context,
                "embedding_provider": record.provider,
                "embedding_model": record.model,
            }
            points.append(
                models.PointStruct(
                    id=uuid5(NAMESPACE_URL, f"documind:{record.chunk_id}"),
                    vector=list(record.vector),
                    payload=payload,
                )
            )

        async def operation() -> None:
            await self._client.upsert(
                collection_name=self._collection_name,
                points=points,
                wait=True,
            )

        await self._retry(operation)

    async def search(
        self,
        *,
        workspace_id: UUID,
        vector: tuple[float, ...],
        limit: int = 10,
        score_threshold: float | None = None,
        document_ids: tuple[UUID, ...] = (),
    ) -> tuple[VectorSearchResult, ...]:
        if len(vector) != self._dimensions:
            raise VectorStoreError(
                "Query vector dimension does not match the configured collection"
            )
        if limit < 1:
            raise ValueError("Search limit must be positive")

        await self.ensure_collection(self._dimensions)

        must_conditions: list[object] = [
                models.FieldCondition(
                    key="workspace_id",
                    match=models.MatchValue(value=str(workspace_id)),
                )
            ]
        if document_ids:
            must_conditions.append(
                models.FieldCondition(
                    key="document_id",
                    match=models.MatchAny(any=[str(document_id) for document_id in document_ids]),
                )
            )
        workspace_filter = models.Filter(must=must_conditions)

        async def operation() -> tuple[VectorSearchResult, ...]:
            response = await self._client.query_points(
                collection_name=self._collection_name,
                query=list(vector),
                query_filter=workspace_filter,
                limit=limit,
                score_threshold=score_threshold,
                with_payload=True,
            )
            results: list[VectorSearchResult] = []
            for point in response.points:
                payload = dict(point.payload or {})
                try:
                    document_id = UUID(str(payload["document_id"]))
                    workspace_id_value = UUID(str(payload["workspace_id"]))
                except (KeyError, ValueError, TypeError) as exc:
                    raise VectorStoreError(
                        "Vector result payload is missing valid identifiers"
                    ) from exc
                raw_page_numbers = payload.get("page_numbers", [])
                page_numbers = (
                    tuple(int(value) for value in raw_page_numbers)
                    if isinstance(raw_page_numbers, list)
                    else ()
                )
                results.append(
                    VectorSearchResult(
                        chunk_id=str(payload.get("chunk_id", point.id)),
                        document_id=document_id,
                        workspace_id=workspace_id_value,
                        page_numbers=page_numbers,
                        page_number=(
                            int(payload["page_number"])
                            if payload.get("page_number") is not None
                            else None
                        ),
                        text=str(payload.get("text", "")),
                        score=float(point.score),
                        payload=payload,
                    )
                )
            return tuple(results)

        return await self._retry(operation)

    async def delete_document(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
    ) -> None:
        if not await self._client.collection_exists(self._collection_name):
            return
        selector = models.Filter(
            must=[
                models.FieldCondition(
                    key="workspace_id",
                    match=models.MatchValue(value=str(workspace_id)),
                ),
                models.FieldCondition(
                    key="document_id",
                    match=models.MatchValue(value=str(document_id)),
                ),
            ]
        )
        await self._retry(
            lambda: self._client.delete(
                collection_name=self._collection_name,
                points_selector=models.FilterSelector(filter=selector),
                wait=True,
            )
        )

    async def delete_chunks(
        self,
        *,
        workspace_id: UUID,
        chunk_ids: tuple[str, ...],
    ) -> None:
        if not chunk_ids:
            return
        if not await self._client.collection_exists(self._collection_name):
            return
        selector = models.Filter(
            must=[
                models.FieldCondition(
                    key="workspace_id",
                    match=models.MatchValue(value=str(workspace_id)),
                ),
                models.FieldCondition(
                    key="chunk_id",
                    match=models.MatchAny(any=list(chunk_ids)),
                ),
            ]
        )
        await self._retry(
            lambda: self._client.delete(
                collection_name=self._collection_name,
                points_selector=models.FilterSelector(filter=selector),
                wait=True,
            )
        )

    async def _retry(self, operation: Callable[[], Awaitable[T]]) -> T:
        for attempt in range(self._max_retries + 1):
            try:
                return await operation()
            except (
                httpx.TransportError,
                UnexpectedResponse,
                ResponseHandlingException,
                TimeoutError,
            ) as exc:
                if attempt >= self._max_retries:
                    raise VectorStoreError(
                        "Qdrant request failed after retries"
                    ) from exc
            await asyncio.sleep(min(2**attempt, 8))
        raise VectorStoreError("Qdrant request exhausted retries")
