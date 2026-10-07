import json, unittest
from kaen.domain import *
from kaen.engine import *
from kaen.providers import DemoProvider, LLMProvider, ProviderError, NebiusTokenFactoryProvider

B = BuyerPrivate(target_price=80, max_budget=100, batna_price=105)
S = SellerPrivate(ask_price=130, min_price=90, batna_price=85)
O = lambda p: Offer("COUNTER", p, 10, 30, "NET_30")

class Bad(LLMProvider):
    name = "bad"
    def generate_text(self, s, p): return "not json {"
    def get_model_info(self): return {"model": "bad"}
    def health_check(self): return {}

class Tests(unittest.TestCase):
    def test_buyer_cannot_exceed_budget(self): self.assertEqual(check_guardrails("BUYER", O(101), B)[0], "BLOCK")
    def test_seller_floor(self): self.assertEqual(check_guardrails("SELLER", O(89), S), ("BLOCK", "SELLER_PRICE_FLOOR_VIOLATION"))
    def test_pii_blocked(self): self.assertEqual(check_guardrails("BUYER", O(90), B, "mail me a@b.com")[1], "PRIVACY_PAYLOAD_POLICY:PII_DETECTED")
    def test_malformed_rejected(self):
        with self.assertRaises(ProviderError): Bad().generate_structured_output("", "", validate_offer)
    def test_no_private_leak_in_prompt(self):
        n = Negotiation(B, S); seen = []
        class Spy(DemoProvider):
            def generate_text(self, s, p): seen.append(p); return super().generate_text(s, p)
        run(n, Spy())
        for p in seen:
            d = json.loads(p)
            other = S if d["role"] == "BUYER" else B
            self.assertNotEqual(other.__dict__, d["own_private"]); self.assertNotIn("max_budget" if d["role"] == "SELLER" else "min_price", d["own_private"])
    def test_deal_needs_human_approval(self):
        n = run(Negotiation(B, S), DemoProvider())
        self.assertEqual(n.status, "AWAITING_HUMAN_APPROVAL")
        with self.assertRaises(PermissionError): execute_contract(n, "x")
        with self.assertRaises(PermissionError): approve_settlement(n, "")
        approve_settlement(n, "jane"); execute_contract(n, "jane")
        self.assertEqual(n.settlement["contract"], "EXECUTED")
        self.assertTrue(B.max_budget >= n.settlement["price"] >= S.min_price)
    def test_no_deal_when_no_overlap(self):
        n = run(Negotiation(BuyerPrivate(60, 70, 70), SellerPrivate(130, 100, 100)), DemoProvider())
        self.assertEqual(n.status, "NO_DEAL")
    def test_audit_trail(self):
        n = run(Negotiation(B, S), DemoProvider())
        self.assertTrue({"START", "GUARDRAIL", "AGREEMENT_REACHED"} <= {e["event"] for e in n.audit})
    def test_unconfigured_nebius_unavailable(self):
        self.assertEqual(NebiusTokenFactoryProvider().health_check()["status"], "unavailable")

if __name__ == "__main__": unittest.main()
