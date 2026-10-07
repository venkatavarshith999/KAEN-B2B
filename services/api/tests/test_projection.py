import unittest
from kaen.domain import BuyerPrivate, SellerPrivate
from kaen.engine import Negotiation, run
from kaen.projection import project
from kaen.providers import DemoProvider

class T(unittest.TestCase):
    def test_projection_matches_run(self):
        n = run(Negotiation(BuyerPrivate(80, 100, 105), SellerPrivate(130, 90, 85)), DemoProvider()); p = project(n.audit)
        self.assertEqual(len(p["guardrails"]), len(p["decisions"])); self.assertTrue(p["offers"] and p["rounds"])
        self.assertTrue(all(g["verdict"] in ("APPROVE", "BLOCK") for g in p["guardrails"]))
        self.assertEqual(sorted(p["rounds"]), list(p["rounds"]))
    def test_no_private_keys_in_rows(self):
        n = run(Negotiation(BuyerPrivate(60, 70, 70), SellerPrivate(130, 100, 100)), DemoProvider())
        for rows in project(n.audit).values():
            for r in (rows.values() if isinstance(rows, dict) else rows): self.assertFalse({"buyer_ceiling", "seller_floor", "max_budget", "min_price"} & set(r))
