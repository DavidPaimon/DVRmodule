import hashlib
import unicodedata

from app.core.errors import AppError
from app.core.store import Store


def normalize_account(account: str) -> str:
    return unicodedata.normalize("NFKC", account).strip().casefold()


class LoginRateLimiter:
    """Ventana fija en el Store; si el Store cae, StoreUnavailable (falla cerrado)."""

    def __init__(
        self, store: Store, max_per_ip_account: int, max_per_account: int, window_seconds: int
    ):
        self.store = store
        self.max_ip = max_per_ip_account
        self.max_account = max_per_account
        self.window = window_seconds

    @staticmethod
    def keys(ip: str, account: str) -> tuple[str, str]:
        digest = hashlib.sha256(normalize_account(account).encode()).hexdigest()[:32]
        return f"rl:ip:{ip}:{digest}", f"rl:acc:{digest}"

    async def reserve(self, ip: str, account: str) -> None:
        """Consume un intento antes de llamar al CMS (el contador es atómico en el Store)."""
        pair, acc = self.keys(ip, account)
        for key, limit in ((pair, self.max_ip), (acc, self.max_account)):
            count, ttl = await self.store.incr_window(key, self.window)
            if count > limit:
                raise AppError(
                    429, "too_many_attempts", "Demasiados intentos. Intenta más tarde.",
                    extra={"retryAfter": ttl}, headers={"Retry-After": str(ttl)},
                )

    async def reset(self, ip: str, account: str) -> None:
        await self.store.delete(*self.keys(ip, account))
