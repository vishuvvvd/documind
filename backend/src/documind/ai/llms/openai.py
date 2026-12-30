"""OpenAI chat completion adapter."""

import asyncio
import json
from collections.abc import AsyncIterator, Sequence

import httpx

from documind.ai.llms.base import (
    LLMMessage,
    LLMResponse,
    LLMStreamChunk,
    TokenUsage,
)


class LLMProviderError(Exception):
    """Safe LLM provider error."""


class OpenAILLMProvider:
    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gpt-4o-mini",
        timeout_seconds: float = 30.0,
        max_retries: int = 3,
        base_url: str = "https://api.openai.com/v1",
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not api_key:
            raise ValueError("OpenAI API key is required")
        self._api_key = api_key
        self._model = model
        self._max_retries = max_retries
        self._base_url = base_url.rstrip("/")
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(timeout_seconds),
        )
        self._owns_client = client is None
        self.provider_name = "openai"

    async def close(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    async def generate(
        self,
        messages: Sequence[LLMMessage],
        *,
        temperature: float = 0.1,
        max_tokens: int = 1024,
    ) -> LLMResponse:
        payload = {
            "model": self._model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": [
                {"role": message.role, "content": message.content}
                for message in messages
            ],
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        for attempt in range(self._max_retries + 1):
            try:
                response = await self._client.post(
                    f"{self._base_url}/chat/completions",
                    headers=headers,
                    json=payload,
                )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                if attempt >= self._max_retries:
                    raise LLMProviderError("OpenAI request failed") from exc
            else:
                if response.status_code == 429 or 500 <= response.status_code < 600:
                    if attempt >= self._max_retries:
                        raise LLMProviderError("OpenAI request exhausted retries")
                elif response.status_code >= 400:
                    raise LLMProviderError("OpenAI request rejected")
                else:
                    try:
                        data = response.json()
                        text = data["choices"][0]["message"]["content"].strip()
                        usage = data.get("usage", {})
                        return LLMResponse(
                            text=text,
                            model=str(data.get("model", self._model)),
                            provider="openai",
                            usage=TokenUsage(
                                input_tokens=int(usage.get("prompt_tokens", 0)),
                                output_tokens=int(usage.get("completion_tokens", 0)),
                                total_tokens=int(
                                    usage.get(
                                        "total_tokens",
                                        usage.get("prompt_tokens", 0)
                                        + usage.get("completion_tokens", 0),
                                    )
                                ),
                            ),
                        )
                    except (KeyError, TypeError, ValueError) as exc:
                        raise LLMProviderError(
                            "OpenAI returned an invalid response"
                        ) from exc
            await asyncio.sleep(min(2**attempt, 8))
        raise LLMProviderError("OpenAI request exhausted retries")

    async def stream(
        self,
        messages: Sequence[LLMMessage],
        *,
        temperature: float = 0.1,
        max_tokens: int = 1024,
    ) -> AsyncIterator[LLMStreamChunk]:
        payload = {
            "model": self._model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
            "stream_options": {"include_usage": True},
            "messages": [
                {"role": message.role, "content": message.content}
                for message in messages
            ],
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        try:
            async with self._client.stream(
                "POST",
                f"{self._base_url}/chat/completions",
                headers=headers,
                json=payload,
            ) as response:
                if response.status_code >= 400:
                    raise LLMProviderError("OpenAI request rejected")
                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data_text = line.removeprefix("data:").strip()
                    if not data_text or data_text == "[DONE]":
                        continue
                    try:
                        data = json.loads(data_text)
                    except ValueError:
                        continue
                    usage = data.get("usage")
                    if usage:
                        yield LLMStreamChunk(
                            usage=TokenUsage(
                                input_tokens=int(usage.get("prompt_tokens", 0)),
                                output_tokens=int(usage.get("completion_tokens", 0)),
                                total_tokens=int(usage.get("total_tokens", 0)),
                            ),
                            model=str(data.get("model", self._model)),
                            finished=True,
                        )
                    choices = data.get("choices", [])
                    if choices:
                        text = choices[0].get("delta", {}).get("content")
                        if text:
                            yield LLMStreamChunk(
                                text=str(text),
                                model=str(data.get("model", self._model)),
                            )
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            raise LLMProviderError("OpenAI streaming request failed") from exc
