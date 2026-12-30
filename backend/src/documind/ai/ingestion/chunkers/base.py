"""Common interface and types for document chunking."""

from dataclasses import dataclass
from typing import Protocol
from uuid import UUID

from documind.ai.ingestion.extractors.base import ExtractionResult


@dataclass(frozen=True, slots=True)
class ChunkConfig:
    chunk_size: int = 1000
    overlap: int = 200

    def __post_init__(self) -> None:
        if self.chunk_size < 1:
            raise ValueError("chunk_size must be at least 1")
        if self.overlap < 0:
            raise ValueError("overlap cannot be negative")
        if self.overlap >= self.chunk_size:
            raise ValueError("overlap must be smaller than chunk_size")


@dataclass(frozen=True, slots=True)
class DocumentChunk:
    document_id: UUID
    chunk_id: str
    order: int
    text: str
    char_count: int
    token_count: int
    page_numbers: tuple[int, ...]
    start_char: int
    end_char: int
    heading_context: str | None = None


class DocumentChunker(Protocol):
    def chunk(
        self,
        document_id: UUID,
        extraction: ExtractionResult,
        config: ChunkConfig,
    ) -> tuple[DocumentChunk, ...]: ...
