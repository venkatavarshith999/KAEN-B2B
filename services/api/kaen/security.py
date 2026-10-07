"""Stdlib-only auth primitives (PBKDF2 password hashing, HS256 JWT, RBAC)."""
import base64, hashlib, hmac, json, os, time
from dotenv import load_dotenv

load_dotenv()
load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".env"))

ROLES = ("ADMIN", "PROCUREMENT_MANAGER", "BUYER_OPERATOR", "VIEWER")
WRITE_ROLES = {"ADMIN", "PROCUREMENT_MANAGER", "BUYER_OPERATOR"}
APPROVE_ROLES = {"ADMIN", "PROCUREMENT_MANAGER"}


def hash_password(pw: str, salt: bytes | None = None) -> str:
    salt = salt or os.urandom(16)
    return f"{salt.hex()}${hashlib.pbkdf2_hmac('sha256', pw.encode(), salt, 200_000).hex()}"


def verify_password(pw: str, stored: str) -> bool:
    salt, _ = stored.split("$")
    return hmac.compare_digest(hash_password(pw, bytes.fromhex(salt)), stored)


def _b64(b: bytes) -> str: return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
def _unb64(s: str) -> bytes: return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _secret() -> bytes:
    s = os.environ.get("JWT_SECRET") or "kaen_secret_key_for_development_testing_12345"
    if len(s) < 16:
        raise RuntimeError("JWT_SECRET must be set (>=16 chars)")
    return s.encode()


def make_token(user_id: int, org_id: int, role: str, ttl: int = 3600) -> str:
    h, p = _b64(b'{"alg":"HS256","typ":"JWT"}'), _b64(json.dumps({"sub": user_id, "org": org_id, "role": role, "exp": int(time.time()) + ttl}).encode())
    return f"{h}.{p}.{_b64(hmac.new(_secret(), f'{h}.{p}'.encode(), hashlib.sha256).digest())}"


def verify_token(tok: str) -> dict:
    try:
        h, p, s = tok.split(".")
        if not hmac.compare_digest(_b64(hmac.new(_secret(), f"{h}.{p}".encode(), hashlib.sha256).digest()), s):
            raise ValueError
        claims = json.loads(_unb64(p))
        if claims["exp"] < time.time() or claims["role"] not in ROLES:
            raise ValueError
        return claims
    except (ValueError, KeyError):
        raise PermissionError("invalid or expired token") from None
