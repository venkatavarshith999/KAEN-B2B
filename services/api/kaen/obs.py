"""Safe LLM invocation metadata + event bus (Redis when configured, in-memory fallback otherwise)."""
import json, os, time, uuid
from datetime import datetime, timezone
from .providers import LLMProvider


class InstrumentedProvider(LLMProvider):
    """Wraps any provider; records only safe metadata (no prompts, no keys, no model reasoning)."""
    def __init__(self, inner: LLMProvider, sink, agent_type="AGENT"):
        self.inner, self.sink, self.name, self.agent_type = inner, sink, inner.name, agent_type

    def get_model_info(self): return self.inner.get_model_info()
    def health_check(self): return self.inner.health_check()

    def generate_text(self, system, prompt):
        t0, started = time.perf_counter(), datetime.now(timezone.utc)
        rec = {"request_id": uuid.uuid4().hex, "provider": self.inner.name, "model": self.get_model_info().get("model"),
               "agent_type": self.agent_type, "started_at": started.isoformat(), "success": False, "error_type": None,
               "latency_ms": None, "tokens": None}
        try:
            out = self.inner.generate_text(system, prompt); rec["success"] = True; return out
        except Exception as e:
            rec["error_type"] = type(e).__name__; raise
        finally:
            rec["latency_ms"] = round((time.perf_counter() - t0) * 1000, 2)  # measured, not estimated
            rec["tokens"] = getattr(self.inner, "last_usage", None)           # only if the provider returned it
            self.sink(rec)


class EventBus:
    def __init__(self, url: str | None = None):
        self.mode, self.local, self.r = "memory", {}, None
        if url:
            try:
                import redis
                self.r = redis.Redis.from_url(url, socket_timeout=1); self.r.ping(); self.mode = "redis"
            except Exception:
                self.r = None  # documented fallback: app keeps working without Redis

    def publish(self, deal_id: int, event: dict):
        msg = json.dumps(event, default=str)
        if self.r:
            self.r.rpush(f"kaen:events:{deal_id}", msg); self.r.expire(f"kaen:events:{deal_id}", 86400)
        else:
            self.local.setdefault(deal_id, []).append(msg)

    def read(self, deal_id: int, start: int = 0) -> list[dict]:
        raw = self.r.lrange(f"kaen:events:{deal_id}", start, -1) if self.r else self.local.get(deal_id, [])[start:]
        return [json.loads(m) for m in raw]


bus = EventBus(os.environ.get("REDIS_URL"))
