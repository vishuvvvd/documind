"""Embedding providers and services."""

from documind.ai.embeddings.base import (
    EmbeddingMetadata,
    EmbeddingProvider,
    EmbeddingResult,
)
from documind.ai.embeddings.openai import (
    EmbeddingProviderError,
    OpenAIEmbeddingProvider,
)

__all__ = [
    "EmbeddingMetadata",
    "EmbeddingProvider",
    "EmbeddingProviderError",
    "EmbeddingResult",
    "OpenAIEmbeddingProvider",
]
