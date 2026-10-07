import os, time, unittest
os.environ["JWT_SECRET"] = "x" * 32
from kaen.security import *

class T(unittest.TestCase):
    def test_password(self):
        h = hash_password("correct horse"); self.assertTrue(verify_password("correct horse", h)); self.assertFalse(verify_password("nope", h))
    def test_token_roundtrip_and_tamper(self):
        t = make_token(1, 7, "VIEWER"); self.assertEqual(verify_token(t)["org"], 7)
        h, p, s = t.split("."); forged = ".".join([h, make_token(1, 9, "ADMIN").split(".")[1], s])
        with self.assertRaises(PermissionError): verify_token(forged)
    def test_expired(self):
        with self.assertRaises(PermissionError): verify_token(make_token(1, 1, "ADMIN", ttl=-5))
    def test_viewer_cannot_approve(self): self.assertNotIn("VIEWER", APPROVE_ROLES | WRITE_ROLES)
if __name__ == "__main__": unittest.main()
