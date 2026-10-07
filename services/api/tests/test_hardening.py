import unittest
from kaen.services import origin_allowed, redact

START = {"event": "START", "zopa": {"buyer_ceiling": 100, "seller_floor": 90, "overlap": 10, "exists": True}}

class T(unittest.TestCase):
    def test_viewer_and_operator_do_not_see_limits(self):
        for role in ("VIEWER", "BUYER_OPERATOR"):
            self.assertEqual(redact(START, role)["zopa"], {"overlap": 10, "exists": True})
        self.assertIn("buyer_ceiling", redact(START, "ADMIN")["zopa"])
    def test_origin(self):
        ok = ["http://localhost:3000"]
        self.assertTrue(origin_allowed("GET", "http://evil.test", ok)); self.assertTrue(origin_allowed("POST", None, ok))
        self.assertTrue(origin_allowed("POST", ok[0], ok)); self.assertFalse(origin_allowed("POST", "http://evil.test", ok))
