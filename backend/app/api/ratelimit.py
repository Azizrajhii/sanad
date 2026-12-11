"""Tiny in-memory sliding-window rate limiter, keyed by client IP."""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request


def client_ip(request: Request) -> str:
    """The caller's IP. Behind Render's proxy it is the LAST X-Forwarded-For entry: the proxy appends the address it
    saw, while earlier entries are whatever the client sent (uvicorn's --forwarded-allow-ips='*' trusts the first one,
    which would let anyone dodge the limit and drain the Gemini quota).
    shortcut: without a proxy in front, a client can still set the header itself; fine for this demo behind Render."""
    xff = request.headers.get("x-forwarded-for", "")
    last = xff.split(",")[-1].strip()
    return last or (request.client.host if request.client else "unknown")


class RateLimiter:
    def __init__(self, limit: int, window_s: int) -> None:
        self.limit, self.window = limit, window_s
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def __call__(self, request: Request) -> None:
        key = client_ip(request)
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                retry = int(self.window - (now - q[0])) + 1
                raise HTTPException(429, f"Too many requests, please retry in {retry} s.", headers={"Retry-After": str(retry)})
            q.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


chat_limiter = RateLimiter(limit=20, window_s=600)
upload_limiter = RateLimiter(limit=5, window_s=3600)
