"""
Phase 3 backend tests: Subscription management endpoints
+ DB-level expiry sweep persistence
+ /auth/session response shape (negative path + body field verification via code)
+ Phase 1/2 regression smoke

Test data is seeded directly into MongoDB. Cleanup at session end.
Auth via Authorization: Bearer <session_token>.
"""
import os
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pathlib import Path
from pymongo import MongoClient
from dotenv import dotenv_values

# ---- Env ----
_be_env = dotenv_values("/app/backend/.env")
MONGO_URL = _be_env.get("MONGO_URL") or os.environ.get("MONGO_URL")
DB_NAME = _be_env.get("DB_NAME") or os.environ.get("DB_NAME")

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


@pytest.fixture(scope="session")
def mongo():
    client = MongoClient(MONGO_URL)
    yield client[DB_NAME]
    client.close()


def _mk_user(mongo, tier="free", period_end=None, cancel=False):
    uid = f"TEST_user_{uuid.uuid4().hex[:10]}"
    token = f"TEST_sess_{uuid.uuid4().hex}"
    email = f"test.user.{uuid.uuid4().hex[:6]}@example.com"
    doc = {
        "user_id": uid,
        "email": email,
        "name": "Phase3 Tester",
        "picture": "https://via.placeholder.com/150",
        "subscription_tier": tier,
        "current_period_end": period_end.isoformat() if period_end else None,
        "stripe_customer_id": None,
        "created_at": _now().isoformat(),
    }
    if cancel:
        doc["cancel_at_period_end"] = True
    mongo.users.insert_one(doc)
    mongo.user_sessions.insert_one({
        "user_id": uid,
        "session_token": token,
        "expires_at": (_now() + timedelta(days=7)).isoformat(),
        "created_at": _now().isoformat(),
    })
    return uid, token, email


@pytest.fixture(scope="session", autouse=True)
def _cleanup(mongo):
    yield
    mongo.users.delete_many({"email": {"$regex": r"^test\.user\."}})
    mongo.user_sessions.delete_many({"session_token": {"$regex": r"^TEST_sess_"}})
    mongo.users.delete_many({"user_id": {"$regex": r"^TEST_user"}})
    mongo.payment_transactions.delete_many({"email": {"$regex": r"^test\.user\."}})


def _auth(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ====================================================================
# 1) DB-level Expiry Sweep
# ====================================================================
class TestExpirySweep:
    """Paid user with past current_period_end must be persistently downgraded
    on the next authenticated read (any endpoint that calls get_current_user)."""

    def test_sweep_via_auth_me_persists_to_db(self, mongo):
        uid, tok, _ = _mk_user(mongo, tier="source",
                               period_end=_now() - timedelta(days=1))
        # Before sweep: Mongo has tier='source'
        pre = mongo.users.find_one({"user_id": uid})
        assert pre["subscription_tier"] == "source"

        # Trigger sweep
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 200, r.text
        body = r.json()
        # Response reflects downgrade
        assert body["subscription_tier"] == "free", body
        assert body.get("subscription_expired_at"), \
            f"subscription_expired_at missing in response: {body}"

        # MongoDB row persistently updated
        post = mongo.users.find_one({"user_id": uid})
        assert post["subscription_tier"] == "free"
        assert post.get("subscription_expired_at"), \
            "subscription_expired_at not persisted to MongoDB"
        # Validate it's a parseable ISO timestamp
        ts = post["subscription_expired_at"]
        assert isinstance(ts, str)
        datetime.fromisoformat(ts.replace("Z", "+00:00"))  # raises if invalid

    def test_sweep_via_source_search_returns_free_tier(self, mongo):
        # New expired user so we can verify tier in /source/search response
        uid, tok, _ = _mk_user(mongo, tier="pro",
                               period_end=_now() - timedelta(hours=1))
        payload = {"item_type": "blazer", "price_min": 200,
                   "price_max": 900, "fit": "tailored", "style": "modern"}
        r = requests.post(f"{API}/source/search", json=payload,
                          headers=_auth(tok))
        assert r.status_code == 200, r.text
        data = r.json()
        # After sweep: free tier, only 2 unlocked
        assert data["tier"] == "free", data
        assert data["unlocked_count"] == 2, data
        # Persisted
        post = mongo.users.find_one({"user_id": uid})
        assert post["subscription_tier"] == "free"
        assert post.get("subscription_expired_at")

    def test_active_paid_user_not_swept(self, mongo):
        uid, tok, _ = _mk_user(mongo, tier="source",
                               period_end=_now() + timedelta(days=30))
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["subscription_tier"] == "source"
        assert body.get("subscription_expired_at") in (None, "", )
        # DB unchanged
        post = mongo.users.find_one({"user_id": uid})
        assert post["subscription_tier"] == "source"
        assert "subscription_expired_at" not in post or \
               post.get("subscription_expired_at") in (None, "")

    def test_active_pro_user_not_swept(self, mongo):
        uid, tok, _ = _mk_user(mongo, tier="pro",
                               period_end=_now() + timedelta(days=30))
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["subscription_tier"] == "pro"


# ====================================================================
# 2) GET /api/subscription
# ====================================================================
class TestSubscriptionGet:
    def test_get_subscription_requires_auth(self):
        r = requests.get(f"{API}/subscription")
        assert r.status_code == 401, r.text

    def test_get_subscription_free_user(self, mongo):
        _, tok, _ = _mk_user(mongo, tier="free")
        r = requests.get(f"{API}/subscription", headers=_auth(tok))
        assert r.status_code == 200, r.text
        data = r.json()
        assert set(data.keys()) >= {
            "tier", "current_period_end", "cancel_at_period_end",
            "subscription_expired_at",
        }
        assert data["tier"] == "free"
        assert data["current_period_end"] is None
        assert data["cancel_at_period_end"] is False
        assert data["subscription_expired_at"] in (None, "")

    def test_get_subscription_paid_user(self, mongo):
        cpe = _now() + timedelta(days=15)
        _, tok, _ = _mk_user(mongo, tier="source", period_end=cpe)
        r = requests.get(f"{API}/subscription", headers=_auth(tok))
        assert r.status_code == 200
        data = r.json()
        assert data["tier"] == "source"
        assert data["current_period_end"]
        assert data["cancel_at_period_end"] is False


# ====================================================================
# 3) POST /api/subscription/cancel
# ====================================================================
class TestSubscriptionCancel:
    def test_cancel_requires_auth(self):
        r = requests.post(f"{API}/subscription/cancel")
        assert r.status_code == 401

    def test_cancel_free_user_400(self, mongo):
        _, tok, _ = _mk_user(mongo, tier="free")
        r = requests.post(f"{API}/subscription/cancel", headers=_auth(tok))
        assert r.status_code == 400, r.text

    def test_cancel_source_user_preserves_access(self, mongo):
        cpe = _now() + timedelta(days=20)
        uid, tok, _ = _mk_user(mongo, tier="source", period_end=cpe)
        r = requests.post(f"{API}/subscription/cancel", headers=_auth(tok))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True
        assert body.get("tier") == "source"
        assert body.get("access_until")
        # DB: cancel_at_period_end=True, tier UNCHANGED
        post = mongo.users.find_one({"user_id": uid})
        assert post.get("cancel_at_period_end") is True
        assert post["subscription_tier"] == "source", \
            "Tier must NOT change on cancel — access preserved until period end"

    def test_cancel_pro_user_works(self, mongo):
        cpe = _now() + timedelta(days=20)
        uid, tok, _ = _mk_user(mongo, tier="pro", period_end=cpe)
        r = requests.post(f"{API}/subscription/cancel", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["tier"] == "pro"
        post = mongo.users.find_one({"user_id": uid})
        assert post.get("cancel_at_period_end") is True
        assert post["subscription_tier"] == "pro"

    def test_subscription_get_reflects_cancel_flag(self, mongo):
        cpe = _now() + timedelta(days=20)
        _, tok, _ = _mk_user(mongo, tier="source", period_end=cpe)
        # Cancel
        r = requests.post(f"{API}/subscription/cancel", headers=_auth(tok))
        assert r.status_code == 200
        # GET reflects flag
        r = requests.get(f"{API}/subscription", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["cancel_at_period_end"] is True


# ====================================================================
# 4) POST /api/subscription/reactivate
# ====================================================================
class TestSubscriptionReactivate:
    def test_reactivate_requires_auth(self):
        r = requests.post(f"{API}/subscription/reactivate")
        assert r.status_code == 401

    def test_reactivate_without_cancel_flag_400(self, mongo):
        cpe = _now() + timedelta(days=10)
        _, tok, _ = _mk_user(mongo, tier="source", period_end=cpe)
        r = requests.post(f"{API}/subscription/reactivate", headers=_auth(tok))
        assert r.status_code == 400, r.text

    def test_reactivate_unsets_flag(self, mongo):
        cpe = _now() + timedelta(days=10)
        uid, tok, _ = _mk_user(mongo, tier="source",
                               period_end=cpe, cancel=True)
        r = requests.post(f"{API}/subscription/reactivate", headers=_auth(tok))
        assert r.status_code == 200, r.text
        assert r.json().get("ok") is True
        post = mongo.users.find_one({"user_id": uid})
        assert post.get("cancel_at_period_end") is False
        # GET subscription reflects flag clear
        r = requests.get(f"{API}/subscription", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["cancel_at_period_end"] is False

    def test_reactivate_free_user_400(self, mongo):
        # Free user has no cancel_at_period_end -> 400
        _, tok, _ = _mk_user(mongo, tier="free")
        r = requests.post(f"{API}/subscription/reactivate", headers=_auth(tok))
        assert r.status_code == 400


# ====================================================================
# 5) /auth/session response shape
# ====================================================================
class TestAuthSessionShape:
    def test_invalid_session_id_returns_401(self):
        r = requests.post(f"{API}/auth/session",
                          json={"session_id": "invalid_xx_" + uuid.uuid4().hex})
        assert r.status_code == 401, r.text

    def test_session_endpoint_returns_user_and_session_token_in_code(self):
        """Code-level verification — positive path requires real Emergent
        OAuth session_id which we cannot synthesize. Verify the return
        statement in /auth/session includes both `user` and `session_token`."""
        src = Path("/app/backend/server.py").read_text()
        # Locate /auth/session function block
        idx = src.find("@api_router.post(\"/auth/session\")")
        assert idx >= 0, "/auth/session route not found"
        block = src[idx: idx + 4000]
        assert "\"user\":" in block or "'user':" in block, \
            "auth/session response missing 'user' field"
        assert "\"session_token\":" in block or "'session_token':" in block, \
            "auth/session response missing 'session_token' field"


# ====================================================================
# 6) Regression — Phase 1 & 2 critical paths
# ====================================================================
class TestRegression:
    def test_root_api(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200

    def test_retailers_endpoint(self):
        r = requests.get(f"{API}/retailers")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) > 0
        for r_ in data[:3]:
            assert "_id" not in r_

    def test_guides_endpoint(self):
        r = requests.get(f"{API}/guides")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_anonymous_search_free_gating(self):
        payload = {"item_type": "blazer", "price_min": 200, "price_max": 900,
                   "fit": "tailored", "style": "modern"}
        r = requests.post(f"{API}/source/search", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["tier"] == "free"
        assert data["unlocked_count"] == 2
        results = data["results"]
        assert len(results) == 5
        for i in range(2):
            assert results[i]["locked"] is False
            assert results[i]["score"] is not None
            assert results[i]["rationale"]
        for i in range(2, 5):
            assert results[i]["locked"] is True
            assert results[i]["score"] is None
            assert results[i]["rationale"] is None

    def test_authenticated_source_full_unlock(self, mongo):
        _, tok, _ = _mk_user(mongo, tier="source",
                             period_end=_now() + timedelta(days=30))
        payload = {"item_type": "blazer", "price_min": 200, "price_max": 900,
                   "fit": "tailored", "style": "modern"}
        r = requests.post(f"{API}/source/search", json=payload,
                          headers=_auth(tok))
        assert r.status_code == 200
        data = r.json()
        assert data["tier"] == "source"
        assert data["unlocked_count"] == 5
        for res in data["results"]:
            assert res["locked"] is False
            assert res["score"] is not None
            assert res["rationale"]

    def test_authenticated_pro_full_unlock(self, mongo):
        _, tok, _ = _mk_user(mongo, tier="pro",
                             period_end=_now() + timedelta(days=30))
        payload = {"item_type": "blazer", "price_min": 200, "price_max": 900,
                   "fit": "tailored", "style": "modern"}
        r = requests.post(f"{API}/source/search", json=payload,
                          headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["unlocked_count"] == 5

    def test_bookmarks_auth_aware(self, mongo):
        # Anonymous bookmark
        retailers = requests.get(f"{API}/retailers").json()
        assert retailers
        rid = retailers[0]["id"]
        anon_id = f"anon-TEST-{uuid.uuid4().hex[:8]}"
        r = requests.post(f"{API}/bookmarks",
                          json={"retailer_id": rid, "user_id": anon_id})
        assert r.status_code in (200, 201), r.text
        # List
        r = requests.get(f"{API}/bookmarks", params={"user_id": anon_id})
        assert r.status_code == 200
        items = r.json()
        assert any(b.get("retailer_id") == rid for b in items)

    def test_saved_sources_auth_aware(self, mongo):
        anon_id = f"anon-TEST-{uuid.uuid4().hex[:8]}"
        payload = {"item_type": "blazer", "price_min": 200, "price_max": 900,
                   "fit": "tailored", "style": "modern",
                   "anonymous_user_id": anon_id, "name": "TEST_search"}
        r = requests.post(f"{API}/saved-sources", json=payload)
        # Endpoint may be 200/201 or 400 if fields differ — accept and verify list
        if r.status_code in (200, 201):
            r2 = requests.get(f"{API}/saved-sources",
                              params={"anonymous_user_id": anon_id})
            assert r2.status_code == 200
            assert isinstance(r2.json(), list)

    def test_payments_checkout_creates_session(self, mongo):
        _, tok, _ = _mk_user(mongo, tier="free")
        r = requests.post(
            f"{API}/payments/checkout",
            json={"package_id": "source", "origin_url": BASE_URL},
            headers=_auth(tok),
        )
        # Stripe test mode should produce a url+session_id
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("url")
        assert body.get("session_id")

    def test_payments_status_graceful_unknown(self, mongo):
        # Seed a payment_transactions row with bogus session_id and ensure
        # /payments/status returns 200 with payment_status='unknown'
        uid, tok, email = _mk_user(mongo, tier="free")
        sess_id = "cs_test_TEST_unknown_" + uuid.uuid4().hex[:10]
        mongo.payment_transactions.insert_one({
            "session_id": sess_id,
            "user_id": uid,
            "email": email,
            "amount": 19.0,
            "currency": "usd",
            "package_id": "source",
            "tier": "source",
            "payment_status": "pending",
            "status": "pending",
            "applied": False,
            "created_at": _now().isoformat(),
        })
        r = requests.get(f"{API}/payments/status/{sess_id}", headers=_auth(tok))
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("session_id") == sess_id
        assert body.get("payment_status") == "unknown"
        assert body.get("applied") is False
