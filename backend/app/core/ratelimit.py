import time
from collections import defaultdict, deque

from app.core.errors import AppError

_PRUNE_AT = 10_000


class LoginRateLimiter:
    def __init__(self, max_attempts: int, window_seconds: int):
        self.max = max_attempts
        self.window = window_seconds
        self._failures: dict[str, deque[float]] = defaultdict(deque)

    def _recent(self, key: str, now: float) -> deque[float]:
        hits = self._failures[key]
        while hits and now - hits[0] >= self.window:
            hits.popleft()
        return hits

    def check(self, key: str) -> None:
        now = time.monotonic()
        hits = self._recent(key, now)
        if len(hits) >= self.max:
            retry = max(1, int(self.window - (now - hits[0])) + 1)
            raise AppError(
                429, "too_many_attempts", "Demasiados intentos. Intenta más tarde.",
                extra={"retryAfter": retry}, headers={"Retry-After": str(retry)},
            )

    def fail(self, key: str) -> None:
        now = time.monotonic()
        if len(self._failures) > _PRUNE_AT:
            for k in [k for k in self._failures if not self._recent(k, now)]:
                del self._failures[k]
        self._recent(key, now).append(now)

    def reset(self, key: str) -> None:
        self._failures.pop(key, None)
