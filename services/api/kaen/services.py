"""Pure, DB-free calculations over persisted audit events (testable without a database)."""
import csv, io


def summarize(events: list[dict]) -> dict:
    s = {"rounds": 0, "first_gap": None, "last_gap": None, "blocks": 0, "passes": 0, "mediator": 0, "duration_s": None,
         "opening": {}, "zopa": None, "outcome": None}
    ts = [e["ts"] for e in events if "ts" in e]
    if len(ts) > 1:
        s["duration_s"] = round(max(ts) - min(ts), 3)
    for e in events:
        n = e["event"]
        s["rounds"] = max(s["rounds"], e.get("round", 0))
        if n == "START": s["zopa"] = e.get("zopa")
        elif n == "OFFER": s["opening"].setdefault(e["agent"], e["price"])
        elif n == "CONVERGENCE":
            s["first_gap"] = e["gap"] if s["first_gap"] is None else s["first_gap"]; s["last_gap"] = e["gap"]
        elif n == "GUARDRAIL": s["blocks" if e["verdict"] == "BLOCK" else "passes"] += 1
        elif n == "MEDIATOR_ACTIVATED": s["mediator"] += 1
        elif n in ("AGREEMENT_REACHED", "NO_DEAL"): s["outcome"] = n
    return s


def deal_health(s: dict, max_rounds: int) -> dict:
    """Every value is derived from recorded events; undefined inputs yield None (UI shows UNAVAILABLE)."""
    fg, lg = s["first_gap"], s["last_gap"]
    align = None if not fg else round(max(0.0, min(1.0, 1 - max(lg, 0) / fg)), 3)
    return {"price_alignment": align, "round_efficiency": round(1 - s["rounds"] / max_rounds, 3) if max_rounds else None,
            "current_gap": lg, "guardrail_blocks": s["blocks"], "mediator_required": s["mediator"] > 0,
            "agreement_probability": None, "agreement_probability_note": "UNAVAILABLE: no model-derived estimate is computed"}


def market_benchmark(s: dict) -> dict:
    """DemoMarketDataProvider. No external provider is configured, so this is explicitly simulated."""
    o = s["opening"]
    if "BUYER" not in o or "SELLER" not in o:
        return {"label": "SIMULATED DEMO DATA", "benchmark": None, "confidence": None, "sources": [], "note": "no opening offers yet"}
    return {"label": "SIMULATED DEMO DATA", "benchmark": round((o["BUYER"] + o["SELLER"]) / 2, 2), "confidence": None,
            "sources": ["demo: midpoint of the two opening offers (NOT live market data)"], "note": "Configure an ExternalMarketDataProvider for real data"}


def analytics(rows: list[dict]) -> dict:
    """rows: {status, settlement, summary}. Reports only what the records contain."""
    closed = [r for r in rows if r["status"] in ("AWAITING_HUMAN_APPROVAL", "APPROVED", "EXECUTED")]
    nd = [r for r in rows if r["status"] == "NO_DEAL"]
    done = len(closed) + len(nd)
    durs = [r["summary"]["duration_s"] for r in rows if r["summary"]["duration_s"] is not None]
    return {"total": len(rows), "closed": len(closed), "no_deal": len(nd), "agreement_rate": round(len(closed) / done, 3) if done else None,
            "avg_rounds": round(sum(r["summary"]["rounds"] for r in rows) / len(rows), 2) if rows else None,
            "avg_duration_s": round(sum(durs) / len(durs), 3) if durs else None,
            "mediator_interventions": sum(r["summary"]["mediator"] for r in rows), "guardrail_blocks": sum(r["summary"]["blocks"] for r in rows),
            "per_deal": [{"id": r["id"], "status": r["status"], "rounds": r["summary"]["rounds"], "final_price": (r["settlement"] or {}).get("price"),
                          "benchmark": market_benchmark(r["summary"])["benchmark"], "duration_s": r["summary"]["duration_s"]} for r in rows]}


def to_csv(rows: list[dict]) -> str:
    out = io.StringIO(); w = csv.writer(out); w.writerow(["deal", "status", "rounds", "final_price", "duration_s"])
    for r in rows:
        w.writerow([f"KAEN-{r['id']}", *[("'" + str(v) if str(v)[:1] in "=+-@" else v) for v in (r["status"], r["rounds"], r["final_price"], r["duration_s"])]])
    return out.getvalue()


PRIVILEGED = ("ADMIN", "PROCUREMENT_MANAGER")


def redact(event: dict, role: str) -> dict:
    """Only privileged roles may see the per-side ceiling/floor that the START event records."""
    if event.get("event") == "START" and event.get("zopa") and role not in PRIVILEGED:
        return {**event, "zopa": {k: v for k, v in event["zopa"].items() if k in ("overlap", "exists")}}
    return event


def origin_allowed(method: str, origin: str | None, allowed: list[str]) -> bool:
    """CSRF defence-in-depth on top of SameSite=Strict: browsers always send Origin on cross-site POSTs."""
    return method in ("GET", "HEAD", "OPTIONS") or origin is None or origin in allowed
