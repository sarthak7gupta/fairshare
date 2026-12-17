import time
from collections import defaultdict
from typing import Dict, List, Tuple
from fastapi import HTTPException, Request, status

class InMemoryRateLimiter:
    """
    Sliding window in-memory rate limiter to prevent bot attacks, DDoS,
    brute-force logins, and transaction spam.
    """
    def __init__(self):
        # ip/key -> list of timestamp floats
        self._history: Dict[str, List[float]] = defaultdict(list)
        self._cleanup_counter = 0

    def is_allowed(self, key: str, max_requests: int, window_seconds: int) -> Tuple[bool, int, int]:
        now = time.time()
        cutoff = now - window_seconds
        
        # Periodic cleanup of expired keys every 200 checks
        self._cleanup_counter += 1
        if self._cleanup_counter > 200:
            self._cleanup_counter = 0
            keys_to_delete = []
            for k, times in self._history.items():
                self._history[k] = [t for t in times if t > cutoff]
                if not self._history[k]:
                    keys_to_delete.append(k)
            for k in keys_to_delete:
                del self._history[k]

        timestamps = [t for t in self._history[key] if t > cutoff]
        remaining = max(0, max_requests - len(timestamps))

        if len(timestamps) >= max_requests:
            retry_after = int(timestamps[0] + window_seconds - now) + 1
            return False, 0, max(1, retry_after)

        timestamps.append(now)
        self._history[key] = timestamps
        return True, remaining - 1, 0

limiter = InMemoryRateLimiter()

def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"

def rate_limit(max_requests: int, window_seconds: int = 60, key_prefix: str = ""):
    async def dependency(request: Request):
        ip = get_client_ip(request)
        key = f"{key_prefix}:{ip}"
        allowed, remaining, retry_after = limiter.is_allowed(key, max_requests, window_seconds)
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Rate limit exceeded. Try again in {retry_after} seconds.",
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(max_requests),
                    "X-RateLimit-Remaining": str(remaining),
                },
            )
    return dependency
