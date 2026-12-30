"""LLM provider factory."""

from documind.ai.llms.base import LLMProvider
from documind.ai.llms.gemini import GeminiLLMProvider
from documind.ai.llms.openai import OpenAILLMProvider
from documind.core.config import Settings


class UnsupportedLLMProviderError(ValueError):
    pass


def create_llm_provider(settings: Settings) -> LLMProvider:
    provider = settings.llm_provider.lower()
    if provider == "openai":
        return OpenAILLMProvider(
            api_key=settings.openai_api_key.get_secret_value(),
            model=settings.llm_model,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
        )
    if provider == "gemini":
        return GeminiLLMProvider(
            api_key=settings.google_api_key.get_secret_value(),
            model=settings.llm_model,
            timeout_seconds=settings.llm_timeout_seconds,
            max_retries=settings.llm_max_retries,
        )
    raise UnsupportedLLMProviderError("The configured LLM provider is not supported")
