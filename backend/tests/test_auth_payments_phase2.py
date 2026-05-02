"""
Phase 2 backend tests: Emergent Google Auth + Stripe + Tier Gating + Auth-aware
saved-sources/bookmarks + anonymous data migration.

Test data is seeded directly into MongoDB using pymongo (no external OAuth
round-trip is required). A cleanup fixture removes all TEST_ / test.user. data
at the end of the session.
"""
import os
import uuid
import pytest
import requests
from datetime import datetime, timezone, timedelta
from pathlib import Path
from pymongo import MongoClient
from dotenv import dotenv_values

# ---- Load backend env ----
_backend_env = dotenv_values("/app/backend/.env")
MONGO_URL = _backend_env.get("MONGO_URL") or os.environ.get("MONGO_URL")
DB_NAME = _backend_env.get("DB_NAME") or os.environ.get("DB_NAME")

# ---- Public backend URL ----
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


def _mk_user(mongo, tier="free", period_end=None, uid_prefix="TEST_user"):
    uid = f"{uid_prefix}_{uuid.uuid4().hex[:10]}"
    token = f"TEST_sess_{uuid.uuid4().hex}"
    email = f"test.user.{uuid.uuid4().hex[:6]}@example.com"
    mongo.users.insert_one({
        "user_id": uid,
        "email": email,
        "name": "Test User",
        "picture": "https://via.placeholder.com/150",
        "subscription_tier": tier,
        "current_period_end": period_end.isoformat() if period_end else None,
        "stripe_customer_id": None,
        "created_at": _now().isoformat(),
    })
    mongo.user_sessions.insert_one({
        "user_id": uid,
        "session_token": token,
        "expires_at": (_now() + timedelta(days=7)).isoformat(),
        "created_at": _now().isoformat(),
    })
    return uid, token, email


@pytest.fixture(scope="session")
def free_user(mongo):
    return _mk_user(mongo, tier="free")


@pytest.fixture(scope="session")
def source_user(mongo):
    return _mk_user(mongo, tier="source", period_end=_now() + timedelta(days=30))


@pytest.fixture(scope="session")
def pro_user(mongo):
    return _mk_user(mongo, tier="pro", period_end=_now() + timedelta(days=30))


@pytest.fixture(scope="session")
def source_past_user(mongo):
    # Subscription expired -> should be downgraded to 'free'
    return _mk_user(mongo, tier="source", period_end=_now() - timedelta(days=1))


@pytest.fixture(scope="session", autouse=True)
def _cleanup(mongo):
    yield
    mongo.users.delete_many({"email": {"$regex": r"^test\.user\."}})
    mongo.user_sessions.delete_many({"session_token": {"$regex": r"^TEST_sess_"}})
    mongo.user_sessions.delete_many({"session_token": {"$regex": r"^test_session"}})
    mongo.users.delete_many({"user_id": {"$regex": r"^TEST_user"}})
    mongo.payment_transactions.delete_many({"email": {"$regex": r"^test\.user\."}})
    mongo.saved_sources.delete_many({"user_id": {"$regex": r"^(TEST_|anon-TEST)"}})
    mongo.bookmarks.delete_many({"user_id": {"$regex": r"^(TEST_|anon-TEST)"}})


def _auth(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


# ====================================================================
# AUTH
# ====================================================================
class TestAuth:
    def test_session_exchange_invalid_returns_401(self):
        r = requests.post(f"{API}/auth/session",
                          json={"session_id": "invalid_xxx_" + uuid.uuid4().hex})
        assert r.status_code == 401, r.text

    def test_me_without_auth_401(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_bearer_returns_user(self, free_user):
        uid, tok, email = free_user
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 200, r.text
        u = r.json()
        assert u["user_id"] == uid
        assert u["email"] == email
        assert u["subscription_tier"] == "free"
        assert "_id" not in u

    def test_logout_deletes_session(self, mongo):
        # Create a throwaway session for this test to avoid disturbing shared fixtures
        uid, tok, _ = _mk_user(mongo, tier="free")
        # Ensure session works
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 200
        # Logout
        r = requests.post(f"{API}/auth/logout", headers=_auth(tok))
        assert r.status_code == 200
        assert r.json().get("ok") is True
        # Subsequent call -> 401
        r = requests.get(f"{API}/auth/me", headers=_auth(tok))
        assert r.status_code == 401


# ====================================================================
# TIER GATING
# ====================================================================
def _search_payload():
    return {"item_type": "blazer", "price_min": 200, "price_max": 900,
            "fit": "tailored", "style": "modern"}


class TestTierGating:
    def test_anonymous_free_tier(self):
        r = requests.post(f"{API}/source/search", json=_search_payload())
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["tier"] == "free"
        assert data["unlocked_count"] == 2
        results = data["results"]
        assert len(results) == 5
        # First 2 unlocked
        for i in range(2):
            assert results[i]["locked"] is False
            assert results[i]["score"] is not None
            assert results[i]["rationale"]
            assert isinstance(results[i]["total_score"], int)
        # Last 3 locked
        for i in range(2, 5):
            assert results[i]["locked"] is True
            assert results[i]["score"] is None
            assert results[i]["rationale"] is None
            assert isinstance(results[i]["total_score"], int)
        for res in results:
            assert "_id" not in res.get("retailer", {})

    def test_authenticated_source_all_unlocked(self, source_user):
        _, tok, _ = source_user
        r = requests.post(f"{API}/source/search", json=_search_payload(),
                          headers=_auth(tok))
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["tier"] == "source"
        assert data["unlocked_count"] == 5
        for res in data["results"]:
            assert res["locked"] is False
            assert res["score"] is not None
            assert res["rationale"]

    def test_authenticated_pro_all_unlocked(self, pro_user):
        _, tok, _ = pro_user
        r = requests.post(f"{API}/source/search", json=_search_payload(),
                          headers=_auth(tok))
        assert r.status_code == 200
        data = r.json()
        assert data["tier"] == "pro"
        assert data["unlocked_count"] == 5

    def test_expired_source_downgrades_to_free(self, source_past_user):
        _, tok, _ = source_past_user
        r = requests.post(f"{API}/source/search", json=_search_payload(),
                          headers=_auth(tok))
        assert r.status_code == 200
        data = r.json()
        assert data["tier"] == "free"
        assert data["unlocked_count"] == 2

    def test_guide_source_respects_tier(self, free_user, source_user):
        # Free
        r = requests.post(f"{API}/source/guide/executive-navy-suit")
        assert r.status_code == 200
        assert r.json()["unlocked_count"] == 2
        # Source
        _, tok, _ = source_user
        r = requests.post(f"{API}/source/guide/executive-navy-suit",
                          headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["unlocked_count"] == 5


# ====================================================================
# SAVED SOURCES + BOOKMARKS AUTH-AWARE
# ====================================================================
class TestAuthAwareSavedSources:
    def test_auth_post_uses_session_user(self, free_user, mongo):
        uid, tok, _ = free_user
        payload = {
            "query": {"item_type": "blazer", "price_min": 200, "price_max": 800,
                      "fit": "tailored", "style": "classic"},
            "retailer_ids": ["suitsupply"],
            "label": "TEST_auth_saved",
        }
        r = requests.post(f"{API}/saved-sources", json=payload, headers=_auth(tok))
        assert r.status_code == 200, r.text
        created = r.json()
        assert created["user_id"] == uid
        assert "_id" not in created
        # GET without user_id query returns only our user's rows
        r = requests.get(f"{API}/saved-sources", headers=_auth(tok))
        assert r.status_code == 200
        rows = r.json()
        assert any(x["id"] == created["id"] for x in rows)
        for row in rows:
            assert row["user_id"] == uid
        # Delete
        r = requests.delete(f"{API}/saved-sources/{created['id']}", headers=_auth(tok))
        assert r.status_code == 200

    def test_anon_saved_sources_still_works(self):
        anon = f"anon-TEST-{uuid.uuid4().hex[:8]}"
        r = requests.post(f"{API}/saved-sources", json={
            "user_id": anon,
            "query": {"item_type": "shirt", "price_min": 50, "price_max": 200,
                      "fit": "slim", "style": "classic"},
            "retailer_ids": ["jcrew"],
            "label": "TEST_anon",
        })
        assert r.status_code == 200
        sid = r.json()["id"]
        r = requests.get(f"{API}/saved-sources", params={"user_id": anon})
        assert r.status_code == 200 and len(r.json()) == 1
        r = requests.delete(f"{API}/saved-sources/{sid}", params={"user_id": anon})
        assert r.status_code == 200

    def test_missing_user_id_returns_400(self):
        r = requests.post(f"{API}/saved-sources", json={
            "query": {"item_type": "shirt", "price_min": 50, "price_max": 200,
                      "fit": "slim", "style": "classic"},
            "retailer_ids": ["jcrew"],
        })
        assert r.status_code == 400, r.text


class TestAuthAwareBookmarks:
    def test_auth_post_idempotent(self, free_user):
        uid, tok, _ = free_user
        r = requests.post(f"{API}/bookmarks",
                          json={"retailer_id": "suitsupply"}, headers=_auth(tok))
        assert r.status_code == 200, r.text
        b1 = r.json()
        assert b1["user_id"] == uid
        assert "_id" not in b1
        # Same (user, retailer) -> same id
        r = requests.post(f"{API}/bookmarks",
                          json={"retailer_id": "suitsupply"}, headers=_auth(tok))
        assert r.status_code == 200
        assert r.json()["id"] == b1["id"]
        # List
        r = requests.get(f"{API}/bookmarks", headers=_auth(tok))
        assert r.status_code == 200
        assert any(x["id"] == b1["id"] for x in r.json())
        # Delete
        r = requests.delete(f"{API}/bookmarks/{b1['id']}", headers=_auth(tok))
        assert r.status_code == 200

    def test_anon_bookmarks_still_work(self):
        anon = f"anon-TEST-{uuid.uuid4().hex[:8]}"
        r = requests.post(f"{API}/bookmarks",
                          json={"user_id": anon, "retailer_id": "zara"})
        assert r.status_code == 200
        bid = r.json()["id"]
        r = requests.get(f"{API}/bookmarks", params={"user_id": anon})
        assert r.status_code == 200
        assert len(r.json()) == 1
        r = requests.delete(f"{API}/bookmarks/{bid}", params={"user_id": anon})
        assert r.status_code == 200

    def test_missing_user_id_returns_400(self):
        r = requests.post(f"{API}/bookmarks", json={"retailer_id": "zara"})
        assert r.status_code == 400


# ====================================================================
# STRIPE PAYMENTS
# ====================================================================
class TestStripePayments:
    def test_checkout_without_auth_401(self):
        r = requests.post(f"{API}/payments/checkout",
                          json={"package_id": "source",
                                "origin_url": "https://example.com"})
        assert r.status_code == 401

    def test_checkout_invalid_package_400(self, free_user):
        _, tok, _ = free_user
        r = requests.post(f"{API}/payments/checkout",
                          json={"package_id": "platinum_xxx",
                                "origin_url": "https://example.com"},
                          headers=_auth(tok))
        assert r.status_code == 400

    def test_checkout_creates_session_and_db_row(self, free_user, mongo):
        _, tok, _ = free_user
        r = requests.post(f"{API}/payments/checkout",
                          json={"package_id": "source",
                                "origin_url": "https://example.com"},
                          headers=_auth(tok))
        if r.status_code != 200:
            pytest.skip(f"Stripe checkout unavailable in test env: "
                        f"{r.status_code} {r.text}")
        data = r.json()
        assert "url" in data and "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        # DB row exists with pending/applied=False
        tx = mongo.payment_transactions.find_one({"session_id": data["session_id"]},
                                                 {"_id": 0})
        assert tx is not None
        assert tx["payment_status"] == "pending"
        assert tx["applied"] is False
        assert tx["package_id"] == "source"
        assert tx["tier"] == "source"

        # Status endpoint
        r = requests.get(f"{API}/payments/status/{data['session_id']}",
                        headers=_auth(tok))
        assert r.status_code == 200, r.text
        st = r.json()
        assert st["session_id"] == data["session_id"]
        assert st["tier"] == "source"
        assert st["applied"] is False  # unpaid test session
        assert "payment_status" in st and "status" in st

    def test_status_requires_creator_auth(self, free_user, source_user, mongo):
        _, tok1, _ = free_user
        _, tok2, _ = source_user
        r = requests.post(f"{API}/payments/checkout",
                          json={"package_id": "pro",
                                "origin_url": "https://example.com"},
                          headers=_auth(tok1))
        if r.status_code != 200:
            pytest.skip("Stripe checkout unavailable")
        sid = r.json()["session_id"]
        # Different user -> 404
        r = requests.get(f"{API}/payments/status/{sid}", headers=_auth(tok2))
        assert r.status_code == 404
        # No auth -> 401
        r = requests.get(f"{API}/payments/status/{sid}")
        assert r.status_code == 401


# ====================================================================
# MIGRATION (code-verified via /auth/session exchange that calls external
# OAuth endpoint. Since we cannot obtain a real session_id in test env, we
# simulate the migration logic by exercising the same DB ops the endpoint
# performs. We validate: anon saved_sources are moved to new user_id; anon
# bookmarks are merged with existing (dedup by retailer_id).)
# ====================================================================
class TestMigrationLogic:
    def test_migration_moves_saved_and_dedups_bookmarks(self, mongo):
        anon = f"anon-TEST-{uuid.uuid4().hex[:8]}"
        new_uid = f"TEST_user_{uuid.uuid4().hex[:8]}"
        # Seed anon data via public API
        r = requests.post(f"{API}/saved-sources", json={
            "user_id": anon,
            "query": {"item_type": "blazer", "price_min": 100, "price_max": 400,
                      "fit": "tailored", "style": "modern"},
            "retailer_ids": ["zara"],
            "label": "TEST_migrate_ss",
        })
        assert r.status_code == 200
        r = requests.post(f"{API}/bookmarks",
                          json={"user_id": anon, "retailer_id": "suitsupply"})
        assert r.status_code == 200
        r = requests.post(f"{API}/bookmarks",
                          json={"user_id": anon, "retailer_id": "zara"})
        assert r.status_code == 200

        # Simulate an existing user who already bookmarked suitsupply
        mongo.users.insert_one({
            "user_id": new_uid, "email": f"test.user.{uuid.uuid4().hex[:6]}@example.com",
            "name": "N", "subscription_tier": "free",
            "current_period_end": None, "stripe_customer_id": None,
            "created_at": _now().isoformat(),
        })
        mongo.bookmarks.insert_one({
            "id": str(uuid.uuid4()), "user_id": new_uid,
            "retailer_id": "suitsupply", "created_at": _now().isoformat(),
        })

        # Apply same migration logic as /auth/session
        ss_res = mongo.saved_sources.update_many(
            {"user_id": anon}, {"$set": {"user_id": new_uid}}
        )
        existing = {d["retailer_id"] for d in mongo.bookmarks.find(
            {"user_id": new_uid}, {"_id": 0, "retailer_id": 1})}
        moved = 0
        for b in list(mongo.bookmarks.find({"user_id": anon}, {"_id": 0})):
            if b["retailer_id"] in existing:
                mongo.bookmarks.delete_one({"id": b["id"]})
            else:
                mongo.bookmarks.update_one({"id": b["id"]},
                                           {"$set": {"user_id": new_uid}})
                moved += 1
        assert ss_res.modified_count == 1
        assert moved == 1  # only "zara" moves; "suitsupply" was dedup-deleted

        # Verify via API: saved-sources now under new_uid
        r = requests.get(f"{API}/saved-sources", params={"user_id": new_uid})
        assert r.status_code == 200
        assert any(x.get("label") == "TEST_migrate_ss" for x in r.json())
        # Bookmarks under new_uid: suitsupply + zara (2 unique)
        r = requests.get(f"{API}/bookmarks", params={"user_id": new_uid})
        assert r.status_code == 200
        rids = sorted(x["retailer_id"] for x in r.json())
        assert rids == ["suitsupply", "zara"]
        # Anon no longer has any
        r = requests.get(f"{API}/saved-sources", params={"user_id": anon})
        assert r.json() == []
        r = requests.get(f"{API}/bookmarks", params={"user_id": anon})
        assert r.json() == []


# ====================================================================
# CORS
# ====================================================================
class TestCORS:
    def test_cors_allows_credentials(self):
        # Preflight
        r = requests.options(f"{API}/auth/me", headers={
            "Origin": BASE_URL,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        })
        # Either 200 or 204 depending on stack
        assert r.status_code in (200, 204), r.text
        assert r.headers.get("access-control-allow-credentials", "").lower() == "true"
