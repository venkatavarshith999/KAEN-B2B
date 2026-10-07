"""Pure projection of engine events into normalized domain rows (the audit log itself stays append-only and separate)."""


def project(events: list[dict]) -> dict:
    out = {"rounds": {}, "offers": [], "decisions": [], "guardrails": [], "mediator": []}
    for e in events:
        n, r = e["event"], e.get("round")
        if n == "OFFER":
            out["offers"].append({"round_no": r, "agent": e["agent"], "action": "OFFER", "price": e["price"]})
        elif n == "CONVERGENCE":
            out["rounds"][r] = {"round_no": r, "price_gap": e["gap"]}
        elif n == "GUARDRAIL":
            out["guardrails"].append({"round_no": r, "agent": e["agent"], "rule": e["rule"], "verdict": e["verdict"], "proposed_price": e["proposed_price"]})
            out["decisions"].append({"round_no": r, "agent": e["agent"], "action": e.get("action", "UNKNOWN"), "reason_code": e.get("reason_code") or None})
        elif n in ("MEDIATOR_ACTIVATED", "MEDIATOR_PROPOSAL"):
            out["mediator"].append({"round_no": r, "kind": n, "action": None, "proposed_price": e.get("price"), "actor": "SYSTEM"})
    return out
