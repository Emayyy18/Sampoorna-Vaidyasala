from __future__ import annotations

import asyncio
import time

import redis.asyncio as aioredis

from app.core.config import get_settings


class InMemoryRedisFallback:
    """Thread-safe async in-memory Redis subset for local dev/testing without Docker."""

    def __init__(self) -> None:
        self._kv: dict[str, tuple[str, float | None]] = {}
        self._zsets: dict[str, list[tuple[str, float]]] = {}
        self._lock = asyncio.Lock()

    async def ping(self) -> bool:
        return True

    async def get(self, key: str) -> str | None:
        async with self._lock:
            item = self._kv.get(key)
            if not item:
                return None
            val, exp = item
            if exp is not None and time.time() > exp:
                del self._kv[key]
                return None
            return val

    async def set(self, key: str, value: str, ex: int | None = None) -> bool:
        async with self._lock:
            exp = time.time() + ex if ex else None
            self._kv[key] = (value, exp)
            return True

    async def delete(self, key: str) -> int:
        async with self._lock:
            existed = 1 if key in self._kv or key in self._zsets else 0
            self._kv.pop(key, None)
            self._zsets.pop(key, None)
            return existed

    async def sliding_window_hit(self, key: str, window_seconds: int, limit: int) -> tuple[bool, int]:
        """Atomically record hit and return (allowed, retry_after_seconds)."""
        now = time.time()
        cutoff = now - window_seconds
        async with self._lock:
            entries = [e for e in self._zsets.get(key, []) if e[1] > cutoff]
            if len(entries) >= limit:
                oldest = entries[0][1]
                retry_after = max(1, int(oldest + window_seconds - now) + 1)
                self._zsets[key] = entries
                return False, retry_after
            entries.append((f"{now}-{len(entries)}", now))
            self._zsets[key] = entries
            return True, 0

    async def clear(self) -> None:
        async with self._lock:
            self._kv.clear()
            self._zsets.clear()


class RedisStore:
    def __init__(self) -> None:
        self._client: aioredis.Redis | None = None
        self._fallback = InMemoryRedisFallback()
        self._using_fallback = True

    async def init(self) -> None:
        settings = get_settings()
        if settings.use_in_memory_redis:
            self._using_fallback = True
            return
        try:
            client = aioredis.from_url(settings.redis_url, decode_responses=True)
            await client.ping()
            self._client = client
            self._using_fallback = False
        except Exception:
            if settings.environment == "production":
                raise
            self._using_fallback = True

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    async def ping(self) -> bool:
        if self._using_fallback or self._client is None:
            return await self._fallback.ping()
        return bool(await self._client.ping())

    async def get(self, key: str) -> str | None:
        if self._using_fallback or self._client is None:
            return await self._fallback.get(key)
        val = await self._client.get(key)
        return str(val) if val is not None else None

    async def set(self, key: str, value: str, ex: int | None = None) -> bool:
        if self._using_fallback or self._client is None:
            return await self._fallback.set(key, value, ex=ex)
        return bool(await self._client.set(key, value, ex=ex))

    async def delete(self, key: str) -> int:
        if self._using_fallback or self._client is None:
            return await self._fallback.delete(key)
        return int(await self._client.delete(key))

    async def sliding_window_hit(self, key: str, window_seconds: int, limit: int) -> tuple[bool, int]:
        if self._using_fallback or self._client is None:
            return await self._fallback.sliding_window_hit(key, window_seconds, limit)

        now = time.time()
        cutoff = now - window_seconds
        pipe = self._client.pipeline()
        pipe.zremrangebyscore(key, 0, cutoff)
        pipe.zcard(key)
        _, current_count = await pipe.execute()
        if int(current_count) >= limit:
            oldest_items = await self._client.zrange(key, 0, 0, withscores=True)
            retry_after = (
                max(1, int(float(oldest_items[0][1]) + window_seconds - now) + 1)
                if oldest_items
                else window_seconds
            )
            return False, retry_after

        member = f"{now}-{id(pipe)}"
        pipe2 = self._client.pipeline()
        pipe2.zadd(key, {member: now})
        pipe2.expire(key, int(window_seconds) + 5)
        await pipe2.execute()
        return True, 0

    async def reset_for_tests(self) -> None:
        if self._using_fallback:
            await self._fallback.clear()


redis_store = RedisStore()
