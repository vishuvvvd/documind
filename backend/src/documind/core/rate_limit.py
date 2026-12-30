"""Small process-local login-rate limiting primitive."""

import asyncio
from collections import deque
from time import monotonic


class LoginRateLimiter:
    """Rate limit login attempts; production deployments should back this with Redis."""

    def __init__(self, *, max_attempts: int = 5, window_seconds: int = 900) -> None:
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._attempts: dict[str, deque[float]] = {}
        self._lock = asyncio.Lock()

    async def is_limited(self, key: str) -> bool:
        now = monotonic()
        async with self._lock:
            attempts = self._attempts.setdefault(key, deque())
            cutoff = now - self.window_seconds
            while attempts and attempts[0] <= cutoff:
                attempts.popleft()
            return len(attempts) >= self.max_attempts

    async def record_failure(self, key: str) -> None:
        async with self._lock:
            attempts = self._attempts.setdefault(key, deque())
            attempts.append(monotonic())

    async def reset(self, key: str) -> None:
        async with self._lock:
            self._attempts.pop(key, None)
