"""Embedding provider factory."""

from documind.ai.embeddings.base import EmbeddingProvider
from documind.ai.embeddings.openai import OpenAIEmbeddingProvider
from documind.core.config import Settings


class UnsupportedEmbeddingProviderError(ValueError):
    pass


def create_embedding_provider(settings: Settings) -> EmbeddingProvider:
    if settings.embedding_provider.lower() == "openai":
        api_key = settings.openai_api_key.get_secret_value()
        return OpenAIEmbeddingProvider(
            api_key=api_key,
            model=settings.embedding_model,
            dimensions=settings.embedding_dimensions,
            batch_size=settings.embedding_batch_size,
            timeout_seconds=settings.embedding_timeout_seconds,
            max_retries=settings.embedding_max_retries,
        )
    raise UnsupportedEmbeddingProviderError(
        "The configured embedding provider is not supported"
    )
