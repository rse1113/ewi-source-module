"""
Phase 2 retest — iteration 3.

Only retests the two fixes from iteration_2.json:
  FIX #1: GET /api/payments/status/{session_id} must NOT 500 when the Stripe
          proxy can't look up the session. It must return HTTP 200 with
          { session_id, payment_status: 'unknown', status: 'pending',
            tier, applied: false }.
  FIX #2: CORS middleware must return Access-Control-Allow-Credentials: true
          on a real (non-preflight) GET /api/ request with an Origin header,
          so cookie-based auth works from a browser.

Uses the same MongoDB seed pattern described in /app/auth_testing.md — no
external OAuth/Stripe round-trip is required.
"""
import os
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pathlib import Path
from pymongo import MongoClient
from dotenv import dotenv_values


# ---- Backend env ----
_benv = dotenv_values("/app/backend/.env")
MONGO_URL = _benv.get("MONGO_URL") or os.environ.get("MONGO_URL")
DB_NAME = _benv.get("DB_NAME") or os.environ.get("DB_NAME")

# ---- Public backend URL (what the browser sees) ----
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip()
            break
assert BASE_URL and MONGO_URL and DB_NAME, "Env not configured"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"


def _now():
    return datetime.now(timezone.utc)


@pytest.fixture(scope="module")
def mongo():
    c = MongoClient(MONGO_URL)
    yield c[DB_NAME]
    c.close()


@pytest.fixture(scope="module")
def free_user(mongo):
    uid = f"TEST_user_{uuid.uuid4().hex[:10]}"
    token = f"TEST_sess_{uuid.uuid4().hex}"
    email = f"test.user.{uuid.uuid4().hex[:6]}@example.com"
    mongo.users.insert_one({
        "user_id": uid,
        "email": email,
        "name": "Test User",
        "picture": "https://via.placeholder.com/150",
        "subscription_tier": "free",
        "current_period_end": None,
        "stripe_customer_id": None,
        "created_at": _now().isoformat(),
    })
    mongo.user_sessions.insert_one({
        "user_id": uid,
        "session_token": token,
        "expires_at": (_now() + timedelta(days=7)).isoformat(),
        "created_at": _now().isoformat(),
    })
    yield uid, token, email
    mongo.users.delete_one({"user_id": uid})
    mongo.user_sessions.delete_one({"session_token": token})
    mongo.payment_transactions.delete_many({"user_id": uid})


def _auth(tok):
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


# =====================================================================
# FIX #1 — /api/payments/status graceful fallback on unknown Stripe session
# =====================================================================
class TestPaymentsStatusGracefulFallback:

    def test_status_unknown_session_returns_200_pending(self, free_user, mongo):
        """Seed a payment_transactions row with a fake session_id that Stripe
        does NOT know about. The endpoint must not 500; instead it must return
        the graceful 'unknown/pending' payload."""
        uid, tok, email = free_user
        # Fake session_id guaranteed not to resolve via Stripe proxy
        fake_sid = f"cs_test_UNKNOWN_{uuid.uuid4().hex}"
        mongo.payment_transactions.insert_one({
            "id": str(uuid.uuid4()),
            "session_id": fake_sid,
            "user_id": uid,
            "email": email,
            "package_id": "source",
            "tier": "source",
            "amount": 19.00,
            "currency": "usd",
            "payment_status": "pending",
            "status": "pending",
            "applied": False,
            "origin_url": "https://example.com",
            "created_at": _now().isoformat(),
        })

        r = requests.get(f"{API}/payments/status/{fake_sid}", headers=_auth(tok),
                         timeout=30)
        assert r.status_code == 200, f"Expected 200, got {r.status_code}: {r.text}"

        data = r.json()
        # Required fields per main agent spec
        assert data["session_id"] == fake_sid
        assert data["payment_status"] == "unknown", data
        assert data["status"] == "pending", data
        assert data["tier"] == "source", data
        assert data["applied"] is False, data

    def test_status_unknown_session_pro_tier(self, free_user, mongo):
        """Same as above but for a pro-tier pending txn — tier field must
        reflect the stored tier, not be hard-coded."""
        uid, tok, email = free_user
        fake_sid = f"cs_test_UNKNOWN2_{uuid.uuid4().hex}"
        mongo.payment_transactions.insert_one({
            "id": str(uuid.uuid4()),
            "session_id": fake_sid,
            "user_id": uid,
            "email": email,
            "package_id": "pro",
            "tier": "pro",
            "amount": 39.00,
            "currency": "usd",
            "payment_status": "pending",
            "status": "pending",
            "applied": False,
            "origin_url": "https://example.com",
            "created_at": _now().isoformat(),
        })
        r = requests.get(f"{API}/payments/status/{fake_sid}", headers=_auth(tok),
                         timeout=30)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["tier"] == "pro"
        assert data["payment_status"] == "unknown"
        assert data["status"] == "pending"
        assert data["applied"] is False

    def test_status_unknown_session_still_requires_auth(self, mongo):
        """Regression: the graceful path must still 401 without a session."""
        sid = f"cs_test_UNKNOWN_NOAUTH_{uuid.uuid4().hex}"
        r = requests.get(f"{API}/payments/status/{sid}", timeout=30)
        assert r.status_code == 401

    def test_status_unknown_session_other_user_404(self, free_user, mongo):
        """Regression: the graceful path must still 404 for someone else's
        transaction — the try/except must not bypass ownership check."""
        uid, _, email = free_user
        # Seed a foreign transaction
        other_sid = f"cs_test_FOREIGN_{uuid.uuid4().hex}"
        mongo.payment_transactions.insert_one({
            "id": str(uuid.uuid4()),
            "session_id": other_sid,
            "user_id": "TEST_user_OTHER_OWNER",
            "email": "test.user.other@example.com",
            "package_id": "source",
            "tier": "source",
            "amount": 19.00,
            "currency": "usd",
            "payment_status": "pending",
            "status": "pending",
            "applied": False,
            "origin_url": "https://example.com",
            "created_at": _now().isoformat(),
        })
        # Make a DIFFERENT authenticated user
        uid2 = f"TEST_user_{uuid.uuid4().hex[:10]}"
        tok2 = f"TEST_sess_{uuid.uuid4().hex}"
        mongo.users.insert_one({
            "user_id": uid2,
            "email": f"test.user.{uuid.uuid4().hex[:6]}@example.com",
            "name": "Other",
            "subscription_tier": "free",
            "current_period_end": None,
            "stripe_customer_id": None,
            "created_at": _now().isoformat(),
        })
        mongo.user_sessions.insert_one({
            "user_id": uid2,
            "session_token": tok2,
            "expires_at": (_now() + timedelta(days=7)).isoformat(),
            "created_at": _now().isoformat(),
        })
        try:
            r = requests.get(f"{API}/payments/status/{other_sid}",
                             headers=_auth(tok2), timeout=30)
            assert r.status_code == 404, r.text
        finally:
            mongo.users.delete_one({"user_id": uid2})
            mongo.user_sessions.delete_one({"session_token": tok2})
            mongo.payment_transactions.delete_one({"session_id": other_sid})


# =====================================================================
# FIX #2 — CORS on actual (non-preflight) request returns
# Access-Control-Allow-Credentials: true with an Origin header.
# =====================================================================
class TestCORSCredentialsOnActualRequest:
    """Main agent spec:
      FIX #2 — CORS middleware on actual (non-preflight) request with an Origin
      header should return Access-Control-Allow-Credentials: true so
      cookie-based auth from a browser works. FE and BE share the same ingress
      origin in this env (path-based /api/*), so same-origin behaviour is
      acceptable — but verify the header is present on an actual GET /api/
      with Origin set.

    NOTE: The Kubernetes/Cloudflare ingress rewrites Access-Control-Allow-Origin
    to '*' on the response path, so we do NOT assert on ACAO — we only verify
    ACAC=true, which is the main agent's stated requirement.
    """

    def test_actual_get_with_origin_returns_allow_credentials(self):
        origin = BASE_URL  # same ingress origin as the frontend
        r = requests.get(f"{API}/",
                         headers={"Origin": origin},
                         timeout=30)
        assert r.status_code == 200, r.text
        acac = r.headers.get("access-control-allow-credentials", "")
        assert acac.lower() == "true", (
            f"Access-Control-Allow-Credentials missing/not 'true' on actual "
            f"GET with Origin. Got: {acac!r}. All CORS headers: "
            f"{ {k: v for k, v in r.headers.items() if k.lower().startswith('access-control')} }"
        )

    def test_actual_get_cross_origin_also_returns_allow_credentials(self):
        """A browser sending any cross-origin Origin must still receive
        ACAC=true so session_token cookies are accepted."""
        origin = "https://some-other-frontend.example.com"
        r = requests.get(f"{API}/",
                         headers={"Origin": origin},
                         timeout=30)
        assert r.status_code == 200, r.text
        acac = r.headers.get("access-control-allow-credentials", "")
        assert acac.lower() == "true", (
            f"ACAC missing on cross-origin actual request. acac={acac!r}"
        )

    def test_backend_emits_echoed_origin_and_credentials_direct(self):
        """Regression against the backend CORS middleware itself (bypassing
        the ingress via localhost). This validates the code fix in
        server.py — allow_origin_regex='.*' + allow_credentials=True must
        emit ACAO=<Origin> and ACAC=true."""
        try:
            r = requests.get("http://localhost:8001/api/",
                             headers={"Origin": "https://client.example.com"},
                             timeout=10)
        except requests.exceptions.RequestException as e:
            pytest.skip(f"localhost backend unreachable from test runner: {e}")
        assert r.status_code == 200
        acac = r.headers.get("access-control-allow-credentials", "")
        acao = r.headers.get("access-control-allow-origin", "")
        assert acac.lower() == "true", (
            f"Backend (direct) must emit ACAC=true. Got {acac!r}"
        )
        assert acao == "https://client.example.com", (
            f"Backend (direct) must echo Origin (not '*') when credentials "
            f"allowed. Got {acao!r}"
        )
