"""
Backend regression tests for EWI Source MVP.

Covers:
- /api/ root health
- Retailers (list/get) + 10 seeded retailers shape
- Guides (list/get) + 6 seeded guide items shape
- Source search & guide-derived source search (scoring ranges & ordering)
- Saved sources CRUD
- Bookmarks CRUD (idempotency)
- _id exclusion across all responses
"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE_URL:
    # Fallback to frontend/.env value
    from pathlib import Path
    fenv = Path("/app/frontend/.env").read_text()
    for line in fenv.splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip()
            break
assert BASE_URL, "REACT_APP_BACKEND_URL not configured"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

EXPECTED_RETAILERS = {
    "suitsupply", "spier-mackay", "todd-snyder", "jcrew", "banana-republic",
    "cos", "uniqlo", "ralph-lauren", "brooks-brothers", "zara",
}
EXPECTED_GUIDES = {
    "executive-navy-suit", "unstructured-blazer", "charcoal-trousers",
    "white-oxford-shirt", "camel-overcoat", "black-derby-shoes",
}


@pytest.fixture(scope="session")
def http():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# -------------------- Health --------------------
class TestHealth:
    def test_root_operational(self, http):
        r = http.get(f"{API}/")
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("status") == "operational"
        assert "EWI" in data.get("message", "")
        assert "_id" not in data


# -------------------- Retailers --------------------
class TestRetailers:
    def test_list_returns_10_seeded(self, http):
        r = http.get(f"{API}/retailers")
        assert r.status_code == 200, r.text
        rows = r.json()
        assert isinstance(rows, list)
        ids = {row["id"] for row in rows}
        assert ids == EXPECTED_RETAILERS, f"Mismatch: got {ids}"
        assert len(rows) == 10

    def test_retailer_schema(self, http):
        rows = http.get(f"{API}/retailers").json()
        required = {"id", "name", "price_tier", "price_min", "price_max",
                    "fit_profile", "style_profile", "category_strengths",
                    "quality_score", "description"}
        for row in rows:
            missing = required - set(row.keys())
            assert not missing, f"{row['id']} missing: {missing}"
            assert "_id" not in row
            assert isinstance(row["category_strengths"], list)
            assert 0 <= row["quality_score"] <= 100
            assert row["price_min"] <= row["price_max"]
            assert row["price_tier"] in {"value", "mid", "premium", "luxury"}
            assert row["fit_profile"] in {"slim", "tailored", "relaxed"}
            assert row["style_profile"] in {"classic", "modern", "minimalist"}

    def test_get_retailer_valid(self, http):
        r = http.get(f"{API}/retailers/suitsupply")
        assert r.status_code == 200
        data = r.json()
        assert data["id"] == "suitsupply"
        assert data["name"] == "SuitSupply"
        assert "_id" not in data

    def test_get_retailer_invalid_404(self, http):
        r = http.get(f"{API}/retailers/does-not-exist-{uuid.uuid4()}")
        assert r.status_code == 404


# -------------------- Guides --------------------
class TestGuides:
    def test_list_returns_6_seeded(self, http):
        r = http.get(f"{API}/guides")
        assert r.status_code == 200
        rows = r.json()
        ids = {row["id"] for row in rows}
        assert ids == EXPECTED_GUIDES, f"Mismatch: got {ids}"
        assert len(rows) == 6

    def test_guide_schema_no_objectid(self, http):
        rows = http.get(f"{API}/guides").json()
        for row in rows:
            assert "_id" not in row
            for key in ("id", "title", "category", "subtitle", "fit_target",
                        "style_target", "price_min", "price_max", "notes"):
                assert key in row, f"missing {key} in {row.get('id')}"

    def test_get_guide_valid(self, http):
        r = http.get(f"{API}/guides/executive-navy-suit")
        assert r.status_code == 200
        data = r.json()
        assert data["category"] == "suit"
        assert "_id" not in data

    def test_get_guide_invalid_404(self, http):
        r = http.get(f"{API}/guides/no-such-guide")
        assert r.status_code == 404


# -------------------- Source Search --------------------
class TestSourceSearch:
    def _basic_payload(self, **overrides):
        body = {
            "item_type": "blazer",
            "price_min": 200,
            "price_max": 800,
            "fit": "tailored",
            "style": "classic",
            "occasion": "business",
            "color": "navy",
            "fabric": "wool",
            "body_type": "athletic",
        }
        body.update(overrides)
        return body

    def test_search_returns_ranked_recommendations(self, http):
        r = http.post(f"{API}/source/search", json=self._basic_payload())
        assert r.status_code == 200, r.text
        data = r.json()
        assert "query_id" in data and isinstance(data["query_id"], str)
        results = data["results"]
        assert len(results) == 10  # all retailers scored

        prev_total = 999
        for rec in results:
            assert "_id" not in rec.get("retailer", {})
            score = rec["score"]
            assert 0 <= score["price_match"] <= 25
            assert 0 <= score["fit_alignment"] <= 25
            assert 0 <= score["style_compatibility"] <= 20
            assert 0 <= score["category_strength"] <= 15
            assert 0 <= score["consistency_quality"] <= 15
            assert 0 <= score["total"] <= 100
            expected_total = (score["price_match"] + score["fit_alignment"] +
                              score["style_compatibility"] + score["category_strength"] +
                              score["consistency_quality"])
            assert score["total"] == expected_total
            assert isinstance(rec["rationale"], str) and len(rec["rationale"]) > 0
            # sorted descending by total
            assert score["total"] <= prev_total
            prev_total = score["total"]

    def test_fit_slim_modern_favors_suitsupply_zara_over_cos(self, http):
        body = self._basic_payload(fit="slim", style="modern", item_type="blazer")
        r = http.post(f"{API}/source/search", json=body)
        assert r.status_code == 200
        results = {x["retailer"]["id"]: x["score"] for x in r.json()["results"]}
        # fit_alignment for slim retailers (suitsupply/zara) must beat relaxed cos
        assert results["suitsupply"]["fit_alignment"] > results["cos"]["fit_alignment"]
        assert results["zara"]["fit_alignment"] > results["cos"]["fit_alignment"]

    def test_shoes_category_penalizes_non_shoe_retailers(self, http):
        body = self._basic_payload(item_type="shoes", price_min=200, price_max=1200)
        r = http.post(f"{API}/source/search", json=body)
        assert r.status_code == 200
        results = {x["retailer"]["id"]: x["score"] for x in r.json()["results"]}
        # No seeded retailer has 'shoes' in category_strengths -> all should drop to ~6
        for rid, sc in results.items():
            assert sc["category_strength"] == 6, f"{rid} got {sc['category_strength']}"

    def test_search_persists_query(self, http):
        # Sanity: two consecutive searches both succeed and return distinct query_ids
        a = http.post(f"{API}/source/search", json=self._basic_payload()).json()["query_id"]
        b = http.post(f"{API}/source/search", json=self._basic_payload()).json()["query_id"]
        assert a != b


# -------------------- Source by Guide --------------------
class TestSourceByGuide:
    def test_source_for_valid_guide(self, http):
        r = http.post(f"{API}/source/guide/executive-navy-suit")
        assert r.status_code == 200
        data = r.json()
        assert "query_id" in data
        results = data["results"]
        assert len(results) == 10
        # Suit specialists should appear in top results
        top_ids = [x["retailer"]["id"] for x in results[:5]]
        # At least one of the suit-strong retailers in top 5
        assert any(x in top_ids for x in ["suitsupply", "spier-mackay",
                                          "ralph-lauren", "brooks-brothers"])

    def test_source_for_invalid_guide_404(self, http):
        r = http.post(f"{API}/source/guide/missing-guide-xyz")
        assert r.status_code == 404


# -------------------- Saved Sources --------------------
class TestSavedSources:
    @pytest.fixture(scope="class")
    def user_id(self):
        return f"TEST_user_{uuid.uuid4()}"

    def test_create_list_delete_saved(self, http, user_id):
        payload = {
            "user_id": user_id,
            "query": {
                "item_type": "blazer", "price_min": 200, "price_max": 800,
                "fit": "tailored", "style": "classic",
            },
            "retailer_ids": ["suitsupply", "todd-snyder"],
            "label": "TEST_label",
        }
        # Create
        r = http.post(f"{API}/saved-sources", json=payload)
        assert r.status_code == 200, r.text
        created = r.json()
        assert "_id" not in created
        assert created["user_id"] == user_id
        assert created["label"] == "TEST_label"
        assert created["retailer_ids"] == ["suitsupply", "todd-snyder"]
        assert created["query"]["item_type"] == "blazer"
        sid = created["id"]

        # Create a second to verify newest-first ordering
        payload2 = dict(payload, label="TEST_label_2")
        r2 = http.post(f"{API}/saved-sources", json=payload2)
        assert r2.status_code == 200
        sid2 = r2.json()["id"]

        # List
        r = http.get(f"{API}/saved-sources", params={"user_id": user_id})
        assert r.status_code == 200
        rows = r.json()
        assert len(rows) >= 2
        ids = [x["id"] for x in rows]
        assert sid in ids and sid2 in ids
        # Newest-first: sid2 created after sid -> sid2 must come first
        assert ids.index(sid2) < ids.index(sid)
        for row in rows:
            assert "_id" not in row

        # Delete
        r = http.delete(f"{API}/saved-sources/{sid}", params={"user_id": user_id})
        assert r.status_code == 200
        # Delete again -> 404
        r = http.delete(f"{API}/saved-sources/{sid}", params={"user_id": user_id})
        assert r.status_code == 404

        # cleanup second
        http.delete(f"{API}/saved-sources/{sid2}", params={"user_id": user_id})


# -------------------- Bookmarks --------------------
class TestBookmarks:
    @pytest.fixture(scope="class")
    def user_id(self):
        return f"TEST_user_{uuid.uuid4()}"

    def test_create_idempotent_list_delete(self, http, user_id):
        # Create first
        r = http.post(f"{API}/bookmarks",
                      json={"user_id": user_id, "retailer_id": "suitsupply"})
        assert r.status_code == 200, r.text
        b1 = r.json()
        assert "_id" not in b1
        assert b1["retailer_id"] == "suitsupply"
        bid = b1["id"]

        # Idempotency: same payload returns same id
        r = http.post(f"{API}/bookmarks",
                      json={"user_id": user_id, "retailer_id": "suitsupply"})
        assert r.status_code == 200
        assert r.json()["id"] == bid

        # Second distinct
        r = http.post(f"{API}/bookmarks",
                      json={"user_id": user_id, "retailer_id": "zara"})
        assert r.status_code == 200
        bid2 = r.json()["id"]
        assert bid2 != bid

        # List
        r = http.get(f"{API}/bookmarks", params={"user_id": user_id})
        assert r.status_code == 200
        rows = r.json()
        assert len(rows) == 2
        for row in rows:
            assert "_id" not in row

        # Delete
        r = http.delete(f"{API}/bookmarks/{bid}", params={"user_id": user_id})
        assert r.status_code == 200
        # Wrong user -> 404
        r = http.delete(f"{API}/bookmarks/{bid2}", params={"user_id": "TEST_other"})
        assert r.status_code == 404
        # Cleanup
        http.delete(f"{API}/bookmarks/{bid2}", params={"user_id": user_id})

        # Final list empty
        r = http.get(f"{API}/bookmarks", params={"user_id": user_id})
        assert r.status_code == 200
        assert r.json() == []
