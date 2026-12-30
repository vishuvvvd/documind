"""Provider-independent embedding interface."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol


class EmbeddingProviderError(Exception):
    """Safe embedding-provider failure without request content or credentials."""

    def __init__(self, message: str, *, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


@dataclass(frozen=True, slots=True)
class EmbeddingMetadata:
    provider: str
    model: str
    dimensions: int


@dataclass(frozen=True, slots=True)
class EmbeddingResult:
    vectors: tuple[tuple[float, ...], ...]
    metadata: EmbeddingMetadata


class EmbeddingProvider(Protocol):
    @property
    def metadata(self) -> EmbeddingMetadata: ...

    async def embed(self, texts: Sequence[str]) -> EmbeddingResult: ...
