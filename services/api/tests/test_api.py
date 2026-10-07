"""Integration tests (FastAPI TestClient + sqlite). Skipped automatically when FastAPI is not installed."""
import importlib.util, os, unittest
HAVE = all(importlib.util.find_spec(m) for m in ("fastapi", "sqlalchemy", "httpx"))
if HAVE:
    os.environ.update(JWT_SECRET="integration-secret-123456", LLM_PROVIDER="demo", DATABASE_URL="sqlite:///kaen_test.db", KAEN_AUTO_CREATE_TABLES="1")
    from fastapi.testclient import TestClient
    from kaen import app as A

BODY = {"buyer": "A Co", "seller": "B Co", "product": "Widgets", "quantity": 10, "delivery_days": 14,
        "buyer_config": {"target_price": 80, "max_budget": 100, "batna_price": 105}, "seller_config": {"ask_price": 130, "min_price": 90, "batna_price": 85}}

@unittest.skipUnless(HAVE, "NOT RUN: fastapi/sqlalchemy/httpx unavailable")
class Api(unittest.TestCase):
    def setUp(self):
        A.Base.metadata.drop_all(A.engine)
        A.Base.metadata.create_all(A.engine)
        self.c = TestClient(A.app)
    def reg(self, email, org):
        c = TestClient(A.app); r = c.post("/api/auth/register", json={"email": email, "password": "password123", "organization": org}); self.assertEqual(r.status_code, 200)
        self.assertIn("httponly", r.headers["set-cookie"].lower()); self.assertNotIn("token", r.json()); return c
    def test_unauthenticated_rejected(self): self.assertEqual(self.c.get("/api/deals").status_code, 401)
    def test_full_flow_and_contract_protection(self):
        c = self.reg("a@x.test", "OrgA"); d = c.post("/api/deals", json=BODY).json(); self.assertNotIn("buyer_private", d)
        A._run_job(d["id"], c.get("/api/auth/session").json()["org_id"])
        d = c.get(f"/api/deals/{d['id']}").json(); self.assertEqual(d["status"], "AWAITING_HUMAN_APPROVAL")
        self.assertEqual(c.post(f"/api/deals/{d['id']}/contract").status_code, 409)
        self.assertEqual(c.post(f"/api/deals/{d['id']}/approve").status_code, 200)
        self.assertEqual(c.post(f"/api/deals/{d['id']}/contract").json()["settlement"]["contract"], "EXECUTED")
        self.assertTrue(c.get(f"/api/deals/{d['id']}/invocations").json())
        self.assertIn("text/csv", c.get("/api/history?fmt=csv").headers["content-type"])
    def test_org_isolation(self):
        a, b = self.reg("a2@x.test", "OrgA2"), self.reg("b2@x.test", "OrgB2"); did = a.post("/api/deals", json=BODY).json()["id"]
        self.assertEqual(b.get(f"/api/deals/{did}").status_code, 404); self.assertEqual(b.post(f"/api/deals/{did}/start").status_code, 404)
    def test_incoherent_config_rejected(self):
        c = self.reg("c@x.test", "OrgC"); bad = {**BODY, "buyer_config": {**BODY["buyer_config"], "target_price": 500}}
        self.assertEqual(c.post("/api/deals", json=bad).status_code, 422)
    def test_cross_origin_post_blocked(self):
        c = self.reg("d@x.test", "OrgD"); self.assertEqual(c.post("/api/deals", json=BODY, headers={"origin": "http://evil.test"}).status_code, 403)
