"""Google Gemini chat adapter."""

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
from documind.ai.llms.openai import LLMProviderError


class GeminiLLMProvider:
    def __init__(
        self,
        *,
        api_key: str,
        model: str = "gemini-2.5-flash",
        timeout_seconds: float = 30.0,
        max_retries: int = 3,
        base_url: str = "https://generativelanguage.googleapis.com",
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not api_key:
            raise ValueError("Gemini API key is required")
        self._api_key = api_key
        self._model = model
        self._max_retries = max_retries
        self._base_url = base_url.rstrip("/")
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(timeout_seconds),
        )
        self._owns_client = client is None
        self.provider_name = "gemini"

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
        system_parts = [
            message.content
            for message in messages
            if message.role == "system"
        ]
        contents = [
            {
                "role": "user" if message.role == "user" else "model",
                "parts": [{"text": message.content}],
            }
            for message in messages
            if message.role != "system"
        ]
        payload: dict[str, object] = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
            },
        }
        if system_parts:
            payload["system_instruction"] = {
                "parts": [{"text": "\n\n".join(system_parts)}]
            }

        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }
        url = f"{self._base_url}/v1beta/models/{self._model}:generateContent"

        for attempt in range(self._max_retries + 1):
            try:
                response = await self._client.post(
                    url,
                    headers=headers,
                    json=payload,
                )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                if attempt >= self._max_retries:
                    raise LLMProviderError("Gemini request failed") from exc
            else:
                if response.status_code == 429 or 500 <= response.status_code < 600:
                    if attempt >= self._max_retries:
                        raise LLMProviderError("Gemini request exhausted retries")
                elif response.status_code >= 400:
                    raise LLMProviderError("Gemini request rejected")
                else:
                    try:
                        data = response.json()
                        parts = data["candidates"][0]["content"]["parts"]
                        text = "".join(
                            str(part["text"])
                            for part in parts
                            if "text" in part
                        ).strip()
                        usage = data.get("usageMetadata", {})
                        return LLMResponse(
                            text=text,
                            model=self._model,
                            provider="gemini",
                            usage=TokenUsage(
                                input_tokens=int(
                                    usage.get("promptTokenCount", 0)
                                ),
                                output_tokens=int(
                                    usage.get("candidatesTokenCount", 0)
                                ),
                                total_tokens=int(
                                    usage.get("totalTokenCount", 0)
                                ),
                            ),
                        )
                    except (KeyError, TypeError, ValueError) as exc:
                        raise LLMProviderError(
                            "Gemini returned an invalid response"
                        ) from exc
            await asyncio.sleep(min(2**attempt, 8))
        raise LLMProviderError("Gemini request exhausted retries")

    async def stream(
        self,
        messages: Sequence[LLMMessage],
        *,
        temperature: float = 0.1,
        max_tokens: int = 1024,
    ) -> AsyncIterator[LLMStreamChunk]:
        system_parts = [
            message.content
            for message in messages
            if message.role == "system"
        ]
        contents = [
            {
                "role": "user" if message.role == "user" else "model",
                "parts": [{"text": message.content}],
            }
            for message in messages
            if message.role != "system"
        ]
        payload: dict[str, object] = {
            "contents": contents,
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_tokens,
            },
        }
        if system_parts:
            payload["system_instruction"] = {
                "parts": [{"text": "\n\n".join(system_parts)}]
            }
        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }
        url = (
            f"{self._base_url}/v1beta/models/{self._model}"
            ":streamGenerateContent?alt=sse"
        )

        try:
            async with self._client.stream(
                "POST",
                url,
                headers=headers,
                json=payload,
            ) as response:
                if response.status_code >= 400:
                    raise LLMProviderError("Gemini request rejected")
                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data_text = line.removeprefix("data:").strip()
                    if not data_text:
                        continue
                    try:
                        data = json.loads(data_text)
                    except ValueError:
                        continue
                    candidates = data.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        text = "".join(
                            str(part["text"])
                            for part in parts
                            if "text" in part
                        )
                        if text:
                            yield LLMStreamChunk(text=text, model=self._model)
                    usage = data.get("usageMetadata")
                    if usage:
                        yield LLMStreamChunk(
                            usage=TokenUsage(
                                input_tokens=int(
                                    usage.get("promptTokenCount", 0)
                                ),
                                output_tokens=int(
                                    usage.get("candidatesTokenCount", 0)
                                ),
                                total_tokens=int(
                                    usage.get("totalTokenCount", 0)
                                ),
                            ),
                            model=self._model,
                            finished=True,
                        )
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            raise LLMProviderError("Gemini streaming request failed") from exc
