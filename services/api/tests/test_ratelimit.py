import unittest
from kaen.ratelimit import RateLimiter

class T(unittest.TestCase):
    def test_blocks_then_recovers(self):
        t = [0.0]; r = RateLimiter(2, 10, clock=lambda: t[0])
        self.assertTrue(r.allow("a")); self.assertTrue(r.allow("a")); self.assertFalse(r.allow("a"))
        self.assertTrue(r.allow("b")); t[0] = 11; self.assertTrue(r.allow("a"))
