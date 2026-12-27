"""Thread-safe sliding-window rate limiter (in-memory MVP; swappable to Redis later)."""

from __future__ import annotations

import math
import threading
import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.errors import AppError


class InMemoryRateLimiter:
    _PRUNE_THRESHOLD = 2048

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._checks = 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()
            self._checks = 0

    def _prune_stale_locked(self, cutoff: float) -> None:
        stale_keys = []
        for k, bucket in self._hits.items():
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                stale_keys.append(k)
        for k in stale_keys:
            self._hits.pop(k, None)

    def check(self, *, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            self._checks += 1
            if self._checks % 256 == 0 or len(self._hits) > self._PRUNE_THRESHOLD:
                self._prune_stale_locked(cutoff)

            bucket = self._hits.get(key)
            if bucket is not None:
                while bucket and bucket[0] <= cutoff:
                    bucket.popleft()
                if not bucket:
                    self._hits.pop(key, None)
                    bucket = None

            if bucket is not None and len(bucket) >= limit:
                retry_after = max(1, math.ceil(window_seconds - (now - bucket[0])))
                raise AppError(
                    status_code=429,
                    code="RATE_LIMITED",
                    message="Too many requests. Please wait and try again.",
                    headers={"Retry-After": str(retry_after)},
                )
            if bucket is None:
                bucket = deque()
                self._hits[key] = bucket
            bucket.append(now)


rate_limiter = InMemoryRateLimiter()


def get_client_ip(request: Request) -> str:
    # Only trust direct client host by default (avoid spoofed X-Forwarded-For unless behind trusted proxy).
    return request.client.host if request.client else "unknown"
