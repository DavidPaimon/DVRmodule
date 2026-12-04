import time
import unicodedata
from collections import defaultdict, deque

from app.core.errors import AppError

_PRUNE_AT = 10_000
_MAX_KEYS = 100_000


def normalize_account(account: str) -> str:
    return unicodedata.normalize("NFKC", account).strip().casefold()


class LoginRateLimiter:
    def __init__(self, max_per_ip_account: int, max_per_account: int, window_seconds: int):
        self.max_ip = max_per_ip_account
        self.max_account = max_per_account
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def _recent(self, key: str, now: float) -> deque[float]:
        hits = self._hits[key]
        while hits and now - hits[0] >= self.window:
            hits.popleft()
        return hits

    def _purge(self, now: float) -> None:
        for key in [k for k in self._hits if not self._recent(k, now)]:
            del self._hits[key]
        while len(self._hits) > _MAX_KEYS:
            del self._hits[next(iter(self._hits))]

    @staticmethod
    def keys(ip: str, account: str) -> tuple[str, str]:
        norm = normalize_account(account)
        return f"ip:{ip}|{norm}", f"acc:{norm}"

    def reserve(self, ip: str, account: str) -> None:
        """Comprueba y consume un intento de forma atómica (sin await entre ambos pasos)."""
        now = time.monotonic()
        if len(self._hits) > _PRUNE_AT:
            self._purge(now)
        pair, acc = self.keys(ip, account)
        for key, limit in ((pair, self.max_ip), (acc, self.max_account)):
            hits = self._recent(key, now)
            if len(hits) >= limit:
                retry = max(1, int(self.window - (now - hits[0])) + 1)
                raise AppError(
                    429, "too_many_attempts", "Demasiados intentos. Intenta más tarde.",
                    extra={"retryAfter": retry}, headers={"Retry-After": str(retry)},
                )
        self._hits[pair].append(now)
        self._hits[acc].append(now)

    def reset(self, ip: str, account: str) -> None:
        for key in self.keys(ip, account):
            self._hits.pop(key, None)
