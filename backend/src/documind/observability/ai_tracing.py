"""Langfuse metadata tracing without sensitive content."""

from contextlib import AbstractContextManager
from typing import Any

from langfuse import Langfuse

from documind.core.config import Settings


class SafeAITracer:
    def __init__(self, settings: Settings) -> None:
        public_key = settings.langfuse_public_key.get_secret_value()
        secret_key = settings.langfuse_secret_key.get_secret_value()
        self._client = (
            Langfuse(
                public_key=public_key,
                secret_key=secret_key,
                host=settings.langfuse_base_url,
            )
            if public_key and secret_key
            else None
        )

    def generation(
        self,
        *,
        name: str,
        provider: str,
        model: str,
        metadata: dict[str, Any] | None = None,
    ) -> AbstractContextManager[Any]:
        if self._client is None:
            return _NullContext()
        return self._client.start_as_current_observation(
            name=name,
            as_type="generation",
            model=model,
            metadata={
                "provider": provider,
                "prompt_content": False,
                "retrieved_content": False,
                **(metadata or {}),
            },
        )


class _NullContext:
    def __enter__(self) -> None:
        return None

    def __exit__(self, *args: object) -> None:
        return None
