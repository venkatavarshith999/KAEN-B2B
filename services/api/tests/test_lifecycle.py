import unittest
from kaen.domain import BuyerPrivate, SellerPrivate
from kaen.engine import *
from kaen.obs import EventBus, InstrumentedProvider
from kaen.providers import DemoProvider, LLMProvider, ProviderError

class Boom(LLMProvider):
    name = "boom"
    def generate_text(self, s, p): raise ProviderError("down")
    def get_model_info(self): return {"model": "m"}
    def health_check(self): return {}

def deal(**kw): return run(Negotiation(BuyerPrivate(80, 100, 105), SellerPrivate(130, 90, 85), **kw), DemoProvider())

class T(unittest.TestCase):
    def test_states(self):
        n = deal(); self.assertEqual(n.settlement["contract"], "PENDING_APPROVAL")
        with self.assertRaises(PermissionError): execute_contract(n, "u")
        approve_settlement(n, "u"); self.assertEqual(n.settlement["contract"], "APPROVED")
        execute_contract(n, "u"); self.assertEqual(n.settlement["contract"], "EXECUTED")
        with self.assertRaises(PermissionError): cancel_contract(n, "u")
        self.assertIn("SETTLEMENT_APPROVED", [e["event"] for e in n.audit])
    def test_request_changes_blocks_execution(self):
        n = deal(); request_changes(n, "u", "lower price"); self.assertEqual(n.settlement["contract"], "DRAFT")
        with self.assertRaises(PermissionError): approve_settlement(n, "u")
        with self.assertRaises(PermissionError): execute_contract(n, "u")
    def test_warranty_only_if_supplied(self):
        self.assertIsNone(deal().settlement["warranty_months"]); self.assertEqual(deal(warranty_months=24).settlement["warranty_months"], 24)
    def test_invocation_records_are_safe_and_measured(self):
        recs = []; run(Negotiation(BuyerPrivate(80, 100, 105), SellerPrivate(130, 90, 85)), InstrumentedProvider(DemoProvider(), recs.append))
        self.assertTrue(recs and all(r["success"] and r["latency_ms"] is not None and "prompt" not in r for r in recs))
    def test_failure_recorded_and_engine_survives(self):
        recs = []; n = run(Negotiation(BuyerPrivate(80, 100, 105), SellerPrivate(130, 90, 85)), InstrumentedProvider(Boom(), recs.append))
        self.assertTrue(recs and not recs[0]["success"] and recs[0]["error_type"] == "ProviderError"); self.assertIn("MODEL_FAILURE", [e["event"] for e in n.audit])
    def test_bus_fallback(self):
        b = EventBus("redis://127.0.0.1:1/0"); self.assertEqual(b.mode, "memory"); b.publish(1, {"event": "X"}); self.assertEqual(b.read(1), [{"event": "X"}])
