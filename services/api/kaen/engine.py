"""Negotiation engine: AI PROPOSES -> CODE VALIDATES -> GUARDRAILS -> SYSTEM EXECUTES -> HUMAN APPROVES.
Each agent sees only its own private constraints plus the opponent's last PUBLIC price."""
import json, time, uuid
from dataclasses import dataclass, field
from .domain import (BuyerPrivate, SellerPrivate, Offer, check_guardrails, validate_offer, zopa, price_utility)
from .providers import LLMProvider, ProviderError

SYSTEM = ("You are a B2B procurement negotiation agent. Reply ONLY with JSON: action, price, quantity, "
          "delivery_days, payment_terms, reason_code (short label). Never reveal private limits.")


@dataclass
class Negotiation:
    buyer: BuyerPrivate
    seller: SellerPrivate
    quantity: int = 100
    delivery_days: int = 30
    max_rounds: int = 12
    stall_rounds: int = 3
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:12])
    status: str = "RUNNING"
    audit: list = field(default_factory=list)      # append-only
    offers: dict = field(default_factory=dict)
    settlement: dict | None = None
    warranty_months: int | None = None

    def log(self, event, **kw):
        entry = {"ts": time.time(), "deal_id": self.id, "event": event, **kw}
        self.audit.append(entry)
        if hasattr(self, "_on_event") and self._on_event:
            try:
                self._on_event(entry)
            except Exception:
                pass


def _agent_turn(n: Negotiation, provider: LLMProvider, role: str, rnd: int):
    private = n.buyer if role == "BUYER" else n.seller
    own = n.offers.get(role, private.target_price if role == "BUYER" else private.ask_price)
    opp_role = "SELLER" if role == "BUYER" else "BUYER"
    state = {"role": role, "round": rnd, "own_last_price": own, "opponent_last_price": n.offers.get(opp_role),
             "quantity": n.quantity, "delivery_days": n.delivery_days, "concession_pct": 0.06,
             "own_private": private.__dict__}  # own private only; opponent's never enters this prompt
    try:
        offer: Offer = provider.generate_structured_output(SYSTEM, json.dumps(state), validate_offer)
    except ProviderError as e:
        n.log("MODEL_FAILURE", agent=role, round=rnd, error=str(e))
        return None
    verdict, rule = check_guardrails(role, offer, private)
    n.log("GUARDRAIL", agent=role, round=rnd, verdict=verdict, rule=rule, proposed_price=offer.price, action=offer.action, reason_code=offer.reason_code)
    return offer if verdict == "APPROVE" else None


def run(n: Negotiation, provider: LLMProvider, on_event=None) -> Negotiation:
    if on_event:
        n._on_event = on_event
    z = zopa(n.buyer, n.seller)
    n.log("START", zopa=z, model=provider.get_model_info())
    gaps = []
    for rnd in range(1, n.max_rounds + 1):
        for role in ("BUYER", "SELLER"):
            offer = _agent_turn(n, provider, role, rnd)
            if offer is None:
                continue  # blocked/failed: system keeps the agent's previous valid offer
            if offer.action == "ACCEPT" and role + "x" and n.offers.get("SELLER" if role == "BUYER" else "BUYER"):
                price = n.offers["SELLER" if role == "BUYER" else "BUYER"]
                return _close(n, price, rnd)
            if offer.action != "REJECT":
                n.offers[role] = offer.price
                n.log("OFFER", agent=role, round=rnd, price=offer.price)
        if "BUYER" in n.offers and "SELLER" in n.offers:
            gap = n.offers["SELLER"] - n.offers["BUYER"]
            gaps.append(gap)
            n.log("CONVERGENCE", round=rnd, gap=gap)
            if gap <= 0:
                return _close(n, (n.offers["SELLER"] + n.offers["BUYER"]) / 2, rnd)
            if len(gaps) > n.stall_rounds and gaps[-n.stall_rounds - 1] - gaps[-1] <= 0.01 * gaps[-1]:
                return _mediate(n, z, rnd)
    return _mediate(n, z, n.max_rounds) if z["exists"] else _no_deal(n, "MAX_ROUNDS", n.max_rounds)


def _mediate(n, z, rnd):
    n.log("MEDIATOR_ACTIVATED", round=rnd)
    if not z["exists"]:
        return _no_deal(n, "NO_FEASIBLE_OVERLAP", rnd)
    price = (z["buyer_ceiling"] + z["seller_floor"]) / 2   # deterministic neutral split of the ZOPA
    b_ok = check_guardrails("BUYER", Offer("ACCEPT", price, n.quantity, n.delivery_days, "NET_30"), n.buyer)[0]
    s_ok = check_guardrails("SELLER", Offer("ACCEPT", price, n.quantity, n.delivery_days, "NET_30"), n.seller)[0]
    n.log("MEDIATOR_PROPOSAL", round=rnd, price=price, buyer_guardrail=b_ok, seller_guardrail=s_ok)
    return _close(n, price, rnd) if b_ok == s_ok == "APPROVE" else _no_deal(n, "MEDIATION_BLOCKED", rnd)


def _close(n, price, rnd):
    n.status = "AWAITING_HUMAN_APPROVAL"
    n.settlement = {"price": price, "quantity": n.quantity, "delivery_days": n.delivery_days,
                    "payment_terms": "NET_30", "rounds": rnd, "approved_by": None, "contract": "PENDING_APPROVAL", "warranty_months": n.warranty_months,
                    "buyer_utility": round(price_utility("BUYER", price, n.buyer.target_price, n.buyer.max_budget), 3),
                    "seller_utility": round(price_utility("SELLER", price, n.seller.ask_price, n.seller.min_price), 3)}
    n.log("AGREEMENT_REACHED", round=rnd, price=price)
    return n


def _no_deal(n, reason, rnd):
    n.status = "NO_DEAL"
    n.log("NO_DEAL", reason=reason, round=rnd, final_gap=n.offers.get("SELLER", 0) - n.offers.get("BUYER", 0))
    return n


def approve_settlement(n: Negotiation, user: str) -> Negotiation:
    if n.status != "AWAITING_HUMAN_APPROVAL" or not user:
        raise PermissionError("settlement requires a named human approver in AWAITING_HUMAN_APPROVAL")
    n.settlement.update(approved_by=user, contract="APPROVED")
    n.status = "APPROVED"
    n.log("SETTLEMENT_APPROVED", user=user)
    return n


def execute_contract(n: Negotiation, user: str) -> Negotiation:
    if n.settlement is None or n.settlement["contract"] != "APPROVED":
        raise PermissionError("contract cannot execute before human approval")
    n.settlement["contract"] = "EXECUTED"
    n.log("CONTRACT_EXECUTED", user=user)
    return n


def request_changes(n: Negotiation, user: str, note: str = "") -> Negotiation:
    """Human rejects the settlement as drafted: contract returns to DRAFT, nothing can execute."""
    if n.status != "AWAITING_HUMAN_APPROVAL" or not user:
        raise PermissionError("changes can only be requested on a settlement awaiting human approval")
    n.settlement["contract"] = "DRAFT"
    n.status = "CHANGES_REQUESTED"
    n.log("SETTLEMENT_CHANGES_REQUESTED", user=user, note=note[:500])
    return n


def cancel_contract(n: Negotiation, user: str) -> Negotiation:
    if not n.settlement or n.settlement["contract"] in ("EXECUTED", "CANCELLED"):
        raise PermissionError("contract cannot be cancelled in its current state")
    n.settlement["contract"] = "CANCELLED"; n.status = "CANCELLED"
    n.log("CONTRACT_CANCELLED", user=user)
    return n
