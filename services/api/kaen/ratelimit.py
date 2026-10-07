import time
from collections import defaultdict, deque


class RateLimiter:
    """Sliding-window limiter keyed by caller (in-process; swap for Redis when running multiple replicas)."""
    def __init__(self, limit: int, window: float, clock=time.monotonic):
        self.limit, self.window, self.clock, self.hits = limit, window, clock, defaultdict(deque)

    def allow(self, key: str) -> bool:
        now, q = self.clock(), self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            return False
        q.append(now)
        return True
