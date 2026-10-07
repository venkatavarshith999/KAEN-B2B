"""Deterministic domain code: schemas, utility, ZOPA, guardrails. The LLM never touches this logic."""
import re
from dataclasses import dataclass

ACTIONS = {"MAKE_OFFER", "COUNTER", "ACCEPT", "REJECT"}
PAYMENT = {"NET_15", "NET_30", "NET_45", "NET_60", "UPFRONT"}
PII = [re.compile(p) for p in (r"[\w.+-]+@[\w-]+\.[\w.]+", r"\b(?:\d[ -]?){13,16}\b",
                               r"\b\d{3}-\d{2}-\d{4}\b", r"\+?\d[\d ()-]{8,}\d")]


@dataclass(frozen=True)
class Offer:
    action: str
    price: float
    quantity: int
    delivery_days: int
    payment_terms: str
    reason_code: str = ""


def validate_offer(d: dict) -> Offer:
    """Strict schema validation. Raises ValueError/KeyError/TypeError on anything malformed."""
    o = Offer(str(d["action"]), float(d["price"]), int(d["quantity"]), int(d["delivery_days"]),
              str(d["payment_terms"]), str(d.get("reason_code", ""))[:64])
    if o.action not in ACTIONS or o.payment_terms not in PAYMENT:
        raise ValueError("enum violation")
    if o.price <= 0 or o.quantity <= 0 or o.delivery_days <= 0:
        raise ValueError("non-positive value")
    return o


@dataclass(frozen=True)
class BuyerPrivate:
    target_price: float
    max_budget: float   # hard ceiling
    batna_price: float
    max_delivery_days: int = 60


@dataclass(frozen=True)
class SellerPrivate:
    ask_price: float
    min_price: float    # hard floor
    batna_price: float
    min_quantity: int = 1


def price_utility(role: str, price: float, best: float, worst: float) -> float:
    span = (worst - best) or 1
    return max(0.0, min(1.0, (worst - price) / span if role == "BUYER" else (price - worst) / ((best - worst) or 1)))


def zopa(buyer: BuyerPrivate, seller: SellerPrivate) -> dict:
    ceiling, floor = min(buyer.max_budget, buyer.batna_price), max(seller.min_price, seller.batna_price)
    return {"buyer_ceiling": ceiling, "seller_floor": floor, "overlap": ceiling - floor, "exists": ceiling >= floor}


def contains_pii(text: str) -> bool:
    return any(p.search(text) for p in PII)


def check_guardrails(role, offer: Offer, private, payload_text: str = ""):
    """Returns (verdict, rule). Verdict: APPROVE | BLOCK. Pure function of code-held state."""
    if contains_pii(payload_text or offer.reason_code):
        return "BLOCK", "PRIVACY_PAYLOAD_POLICY:PII_DETECTED"
    if role == "BUYER":
        if offer.price > min(private.max_budget, private.batna_price):
            return "BLOCK", "BUYER_CEILING_VIOLATION"
        if offer.delivery_days > private.max_delivery_days:
            return "BLOCK", "DELIVERY_LIMIT_VIOLATION"
    else:
        if offer.price < max(private.min_price, private.batna_price):
            return "BLOCK", "SELLER_PRICE_FLOOR_VIOLATION"
        if offer.quantity < private.min_quantity:
            return "BLOCK", "MIN_QUANTITY_VIOLATION"
    return "APPROVE", "ALL_RULES_PASSED"
