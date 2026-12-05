import time
from typing import Protocol

import redis.asyncio as aioredis
from redis.exceptions import RedisError

from app.config import Settings

_MAX_MEMORY_KEYS = 100_000


class StoreUnavailable(Exception):
    """El almacén compartido no responde."""


class Store(Protocol):
    async def get(self, key: str) -> str | None: ...

    async def set(self, key: str, value: str, ttl: int) -> None: ...

    async def delete(self, *keys: str) -> None: ...

    async def incr_window(self, key: str, window: int) -> tuple[int, int]:
        """Suma 1 al contador; la ventana (TTL) empieza en el primer golpe y no se extiende.

        Devuelve (contador, segundos restantes de la ventana). Atómico.
        """
        ...

    async def ping(self) -> None: ...

    async def aclose(self) -> None: ...


class MemoryStore:
    def __init__(self) -> None:
        self._data: dict[str, tuple[float, str]] = {}

    def _live(self, key: str, now: float) -> tuple[float, str] | None:
        item = self._data.get(key)
        if item and item[0] <= now:
            del self._data[key]
            return None
        return item

    def _purge(self, now: float) -> None:
        for key in [k for k, (exp, _) in self._data.items() if exp <= now]:
            del self._data[key]
        while len(self._data) > _MAX_MEMORY_KEYS:
            del self._data[next(iter(self._data))]

    async def get(self, key: str) -> str | None:
        item = self._live(key, time.monotonic())
        return item[1] if item else None

    async def set(self, key: str, value: str, ttl: int) -> None:
        now = time.monotonic()
        if len(self._data) >= _MAX_MEMORY_KEYS:
            self._purge(now)
        self._data[key] = (now + ttl, value)

    async def delete(self, *keys: str) -> None:
        for key in keys:
            self._data.pop(key, None)

    async def incr_window(self, key: str, window: int) -> tuple[int, int]:
        now = time.monotonic()
        item = self._live(key, now)
        if item is None:
            if len(self._data) >= _MAX_MEMORY_KEYS:
                self._purge(now)
            item = (now + window, "0")
        count = int(item[1]) + 1
        self._data[key] = (item[0], str(count))
        return count, max(1, int(item[0] - now) + 1)

    async def ping(self) -> None:
        return None

    async def aclose(self) -> None:
        self._data.clear()


class RedisStore:
    def __init__(self, client: aioredis.Redis):
        self._r = client

    @classmethod
    def from_url(cls, url: str, timeout: float) -> RedisStore:
        return cls(aioredis.from_url(
            url, decode_responses=True, socket_timeout=timeout, socket_connect_timeout=timeout,
        ))

    async def get(self, key: str) -> str | None:
        try:
            return await self._r.get(key)
        except (RedisError, OSError) as exc:
            raise StoreUnavailable(type(exc).__name__) from None

    async def set(self, key: str, value: str, ttl: int) -> None:
        try:
            await self._r.set(key, value, ex=max(1, ttl))
        except (RedisError, OSError) as exc:
            raise StoreUnavailable(type(exc).__name__) from None

    async def delete(self, *keys: str) -> None:
        try:
            await self._r.delete(*keys)
        except (RedisError, OSError) as exc:
            raise StoreUnavailable(type(exc).__name__) from None

    async def incr_window(self, key: str, window: int) -> tuple[int, int]:
        try:
            async with self._r.pipeline(transaction=True) as pipe:
                pipe.incr(key)
                pipe.expire(key, window, nx=True)
                pipe.ttl(key)
                count, _, ttl = await pipe.execute()
        except (RedisError, OSError) as exc:
            raise StoreUnavailable(type(exc).__name__) from None
        return int(count), max(1, int(ttl))

    async def ping(self) -> None:
        try:
            await self._r.ping()
        except (RedisError, OSError) as exc:
            raise StoreUnavailable(type(exc).__name__) from None

    async def aclose(self) -> None:
        await self._r.aclose()


def make_store(settings: Settings) -> Store:
    if settings.redis_url:
        return RedisStore.from_url(settings.redis_url, settings.store_timeout_seconds)
    return MemoryStore()
