"""Provider-independent vector-store interface."""

from dataclasses import dataclass
from typing import Protocol
from uuid import UUID


@dataclass(frozen=True, slots=True)
class VectorRecord:
    chunk_id: str
    document_id: UUID
    workspace_id: UUID
    page_numbers: tuple[int, ...]
    vector: tuple[float, ...]
    text: str
    chunk_order: int
    char_count: int
    token_count: int
    heading_context: str | None = None
    provider: str | None = None
    model: str | None = None


@dataclass(frozen=True, slots=True)
class VectorSearchResult:
    chunk_id: str
    document_id: UUID
    workspace_id: UUID
    page_numbers: tuple[int, ...]
    page_number: int | None
    text: str
    score: float
    payload: dict[str, object]


class VectorStoreError(Exception):
    """Safe vector-store error."""


class VectorStore(Protocol):
    async def ensure_collection(self, dimensions: int) -> None: ...

    async def upsert(self, records: tuple[VectorRecord, ...]) -> None: ...

    async def search(
        self,
        *,
        workspace_id: UUID,
        vector: tuple[float, ...],
        limit: int = 10,
        score_threshold: float | None = None,
        document_ids: tuple[UUID, ...] = (),
    ) -> tuple[VectorSearchResult, ...]: ...

    async def delete_document(
        self,
        *,
        workspace_id: UUID,
        document_id: UUID,
    ) -> None: ...

    async def delete_chunks(
        self,
        *,
        workspace_id: UUID,
        chunk_ids: tuple[str, ...],
    ) -> None: ...
