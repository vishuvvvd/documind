"""Embedding providers and services."""

from documind.ai.embeddings.base import (
    EmbeddingMetadata,
    EmbeddingProvider,
    EmbeddingProviderError,
    EmbeddingResult,
)
from documind.ai.embeddings.openai import OpenAIEmbeddingProvider

__all__ = [
    "EmbeddingMetadata",
    "EmbeddingProvider",
    "EmbeddingProviderError",
    "EmbeddingResult",
    "OpenAIEmbeddingProvider",
]
