import unittest
from kaen.services import *
from kaen.engine import Negotiation, run
from kaen.domain import BuyerPrivate, SellerPrivate
from kaen.providers import DemoProvider

class T(unittest.TestCase):
    def _ev(self, b, s):
        n = run(Negotiation(b, s), DemoProvider()); return [{k: v for k, v in e.items() if k != "deal_id"} for e in n.audit]
    def test_health_from_real_run(self):
        s = summarize(self._ev(BuyerPrivate(80, 100, 105), SellerPrivate(130, 90, 85))); h = deal_health(s, 12)
        self.assertEqual(s["outcome"], "AGREEMENT_REACHED"); self.assertIsNone(h["agreement_probability"]); self.assertGreaterEqual(h["price_alignment"], 0)
    def test_no_deal_analytics_and_labels(self):
        s = summarize(self._ev(BuyerPrivate(60, 70, 70), SellerPrivate(130, 100, 100)))
        a = analytics([{"id": 1, "status": "NO_DEAL", "settlement": None, "summary": s}])
        self.assertEqual(a["agreement_rate"], 0.0); self.assertEqual(market_benchmark(s)["label"], "SIMULATED DEMO DATA")
    def test_empty_analytics_invents_nothing(self):
        a = analytics([]); self.assertIsNone(a["agreement_rate"]); self.assertEqual(a["total"], 0)
    def test_csv_injection_guard(self): self.assertIn("'=", to_csv([{"id": 1, "status": "=cmd", "rounds": 1, "final_price": 1, "duration_s": 1}]))
