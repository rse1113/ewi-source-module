from fastapi import FastAPI, APIRouter, HTTPException, Query, Request, Response, Cookie, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
import httpx
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="EWI Source API")
api_router = APIRouter(prefix="/api")

# ---- Stripe (emergentintegrations) ----
# REMINDER: DO NOT HARDCODE STRIPE KEYS. Keys come from backend/.env only.
from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout, CheckoutSessionRequest
)

STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "sk_test_emergent")

# Fixed subscription packages (server-side only — never accept amounts from FE)
SUBSCRIPTION_PACKAGES = {
    "source": {"tier": "source", "price_usd": 19.00, "label": "EWI Source",     "period_days": 30},
    "pro":    {"tier": "pro",    "price_usd": 39.00, "label": "EWI Source Pro", "period_days": 30},
}

EMERGENT_SESSION_ENDPOINT = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso() -> str:
    return _now().isoformat()


# ------------------------------------------------------------------
# Models
# ------------------------------------------------------------------
class Retailer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    price_tier: str
    price_min: int
    price_max: int
    fit_profile: str
    style_profile: str
    category_strengths: List[str]
    quality_score: int
    description: str


class GuideItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    category: str
    subtitle: str
    fit_target: str
    style_target: str
    price_min: int
    price_max: int
    notes: str


class SourceSearchRequest(BaseModel):
    item_type: str
    price_min: int = 0
    price_max: int = 2000
    fit: str = "tailored"
    style: Optional[str] = "classic"
    color: Optional[str] = None
    fabric: Optional[str] = None
    occasion: Optional[str] = None
    body_type: Optional[str] = None


class ScoreBreakdown(BaseModel):
    price_match: int
    fit_alignment: int
    style_compatibility: int
    category_strength: int
    consistency_quality: int
    total: int


class RetailerRecommendation(BaseModel):
    retailer: Retailer
    score: Optional[ScoreBreakdown] = None
    total_score: int
    rationale: Optional[str] = None
    locked: bool = False


class SourceSearchResponse(BaseModel):
    query_id: str
    tier: str
    unlocked_count: int
    results: List[RetailerRecommendation]


class SaveSourceRequest(BaseModel):
    user_id: Optional[str] = None    # anonymous ident (localStorage uuid)
    query: SourceSearchRequest
    retailer_ids: List[str]
    label: Optional[str] = None


class SavedSource(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    label: Optional[str] = None
    query: dict
    retailer_ids: List[str]
    created_at: str


class BookmarkRequest(BaseModel):
    user_id: Optional[str] = None
    retailer_id: str


class Bookmark(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    retailer_id: str
    created_at: str


# ---- Auth models ----
class SessionExchangeRequest(BaseModel):
    session_id: str
    anonymous_user_id: Optional[str] = None   # for data migration on first login


class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: Optional[str] = None
    picture: Optional[str] = None
    subscription_tier: str = "free"
    current_period_end: Optional[str] = None
    stripe_customer_id: Optional[str] = None
    created_at: str


# ---- Payment models ----
class CheckoutCreateRequest(BaseModel):
    package_id: str                  # "source" | "pro"
    origin_url: str                  # window.location.origin from FE


class CheckoutCreateResponse(BaseModel):
    url: str
    session_id: str


class PaymentStatusResponse(BaseModel):
    session_id: str
    payment_status: str
    status: str
    tier: Optional[str] = None
    applied: bool = False


# ------------------------------------------------------------------
# Seed Data
# ------------------------------------------------------------------
RETAILERS_SEED = [
    {"id": "suitsupply", "name": "SuitSupply", "price_tier": "premium", "price_min": 300, "price_max": 1200, "fit_profile": "slim", "style_profile": "modern", "category_strengths": ["suit", "blazer", "trousers", "shirt"], "quality_score": 88, "description": "Italian-inspired tailoring with consistent slim silhouettes and structured shoulders. A reference point for modern business attire."},
    {"id": "spier-mackay", "name": "Spier & Mackay", "price_tier": "mid", "price_min": 150, "price_max": 700, "fit_profile": "tailored", "style_profile": "classic", "category_strengths": ["suit", "blazer", "shirt", "trousers"], "quality_score": 84, "description": "Canadian tailor known for exceptional value on fully canvassed construction and refined classic proportions."},
    {"id": "todd-snyder", "name": "Todd Snyder", "price_tier": "premium", "price_min": 180, "price_max": 1500, "fit_profile": "tailored", "style_profile": "modern", "category_strengths": ["blazer", "trousers", "coat", "shirt"], "quality_score": 85, "description": "New York designer blending American heritage with modern executive sensibility and elevated fabrics."},
    {"id": "jcrew", "name": "J.Crew", "price_tier": "mid", "price_min": 80, "price_max": 500, "fit_profile": "tailored", "style_profile": "classic", "category_strengths": ["shirt", "trousers", "blazer", "coat"], "quality_score": 74, "description": "Accessible American classic with dependable cuts and a broad executive-appropriate catalog."},
    {"id": "banana-republic", "name": "Banana Republic", "price_tier": "mid", "price_min": 70, "price_max": 450, "fit_profile": "tailored", "style_profile": "modern", "category_strengths": ["trousers", "shirt", "blazer"], "quality_score": 70, "description": "Reliable office-appropriate staples with consistent modern tailoring and approachable pricing."},
    {"id": "cos", "name": "COS", "price_tier": "mid", "price_min": 80, "price_max": 400, "fit_profile": "relaxed", "style_profile": "minimalist", "category_strengths": ["coat", "shirt", "trousers"], "quality_score": 78, "description": "Scandinavian minimalism with architectural silhouettes; ideal for quiet, refined executive wardrobes."},
    {"id": "uniqlo", "name": "Uniqlo", "price_tier": "value", "price_min": 30, "price_max": 200, "fit_profile": "tailored", "style_profile": "minimalist", "category_strengths": ["shirt", "trousers"], "quality_score": 68, "description": "High-utility basics with technical fabrics. Exceptional floor layer value for structured wardrobes."},
    {"id": "ralph-lauren", "name": "Ralph Lauren", "price_tier": "premium", "price_min": 150, "price_max": 2500, "fit_profile": "tailored", "style_profile": "classic", "category_strengths": ["blazer", "shirt", "coat", "suit"], "quality_score": 86, "description": "Definitive American classic codes with a deep archive of refined executive pieces at varying price tiers."},
    {"id": "brooks-brothers", "name": "Brooks Brothers", "price_tier": "premium", "price_min": 120, "price_max": 2000, "fit_profile": "tailored", "style_profile": "classic", "category_strengths": ["shirt", "suit", "blazer"], "quality_score": 82, "description": "Heritage American tailoring with timeless, institutional executive proportions."},
    {"id": "zara", "name": "Zara", "price_tier": "value", "price_min": 30, "price_max": 250, "fit_profile": "slim", "style_profile": "modern", "category_strengths": ["blazer", "trousers", "coat"], "quality_score": 62, "description": "Fast moving modern silhouettes; useful for trend-aware accents though construction varies."},
]

GUIDES_SEED = [
    {"id": "executive-navy-suit", "title": "The Executive Navy Suit", "category": "suit", "subtitle": "Foundational boardroom cornerstone", "fit_target": "tailored", "style_target": "classic", "price_min": 400, "price_max": 1500, "notes": "Mid-weight wool, clean peak or notch lapel, minimal waist suppression. The single most leveraged garment in the executive wardrobe."},
    {"id": "unstructured-blazer", "title": "The Unstructured Blazer", "category": "blazer", "subtitle": "Refined presence without formality", "fit_target": "tailored", "style_target": "modern", "price_min": 250, "price_max": 900, "notes": "Soft shoulder, partially lined, wool-linen or hopsack. Bridges boardrooms and travel with equal authority."},
    {"id": "charcoal-trousers", "title": "Charcoal Worsted Trousers", "category": "trousers", "subtitle": "The quiet workhorse", "fit_target": "tailored", "style_target": "classic", "price_min": 120, "price_max": 450, "notes": "Flat-front, clean break, wool worsted. Pairs with nearly every blazer in a structured wardrobe."},
    {"id": "white-oxford-shirt", "title": "The White Oxford", "category": "shirt", "subtitle": "Unshakeable daily foundation", "fit_target": "tailored", "style_target": "classic", "price_min": 60, "price_max": 250, "notes": "Clean collar architecture, mother-of-pearl buttons, 100% cotton. Ten is rarely too many."},
    {"id": "camel-overcoat", "title": "The Camel Overcoat", "category": "coat", "subtitle": "Signature outer layer", "fit_target": "tailored", "style_target": "classic", "price_min": 400, "price_max": 2500, "notes": "Wool-cashmere blend, knee-length, notch lapel. Worn over every tailored garment in cooler months."},
    {"id": "black-derby-shoes", "title": "Black Leather Derby", "category": "shoes", "subtitle": "Quiet authority underfoot", "fit_target": "tailored", "style_target": "classic", "price_min": 200, "price_max": 1200, "notes": "Polished calfskin, Goodyear welted. Defaults beautifully across suits and tailored separates."},
]

# ------------------------------------------------------------------
# Scoring
# ------------------------------------------------------------------
FIT_NEIGHBORS = {
    "slim": {"slim": 25, "tailored": 17, "relaxed": 8},
    "tailored": {"slim": 17, "tailored": 25, "relaxed": 17},
    "relaxed": {"slim": 8, "tailored": 17, "relaxed": 25},
}
STYLE_NEIGHBORS = {
    "classic": {"classic": 20, "modern": 14, "minimalist": 12},
    "modern": {"classic": 14, "modern": 20, "minimalist": 15},
    "minimalist": {"classic": 12, "modern": 15, "minimalist": 20},
}


def score_retailer(r: dict, req: SourceSearchRequest) -> dict:
    u_lo, u_hi = req.price_min, max(req.price_max, req.price_min + 1)
    overlap_lo = max(u_lo, r["price_min"])
    overlap_hi = min(u_hi, r["price_max"])
    if overlap_hi > overlap_lo:
        overlap = overlap_hi - overlap_lo
        user_span = max(u_hi - u_lo, 1)
        retailer_span = max(r["price_max"] - r["price_min"], 1)
        coverage = min(overlap / user_span, overlap / retailer_span, 1.0)
        price_match = int(round(10 + 15 * coverage))
    else:
        gap = r["price_min"] - u_hi if r["price_min"] > u_hi else u_lo - r["price_max"]
        user_span = max(u_hi - u_lo, 1)
        penalty = min(gap / user_span, 1.0)
        price_match = max(0, int(round(8 * (1 - penalty))))

    fit_alignment = FIT_NEIGHBORS.get(req.fit, {}).get(r["fit_profile"], 12)
    style_req = (req.style or "classic").lower()
    style_compatibility = STYLE_NEIGHBORS.get(style_req, {}).get(r["style_profile"], 12)

    cat = (req.item_type or "").lower().strip()
    if cat in r["category_strengths"]:
        idx = r["category_strengths"].index(cat)
        category_strength = 15 if idx == 0 else (13 if idx == 1 else 11)
    else:
        category_strength = 6

    consistency_quality = int(round((r["quality_score"] / 100) * 15))
    total = price_match + fit_alignment + style_compatibility + category_strength + consistency_quality
    return {
        "price_match": price_match,
        "fit_alignment": fit_alignment,
        "style_compatibility": style_compatibility,
        "category_strength": category_strength,
        "consistency_quality": consistency_quality,
        "total": total,
    }


def build_rationale(r: dict, req: SourceSearchRequest, s: dict) -> str:
    parts = []
    if s["price_match"] >= 20:
        parts.append(f"price band (${r['price_min']}–${r['price_max']}) aligns cleanly with your budget")
    elif s["price_match"] >= 12:
        parts.append("price positioning overlaps with your target")
    else:
        parts.append("price sits outside your target band")
    if s["fit_alignment"] >= 22:
        parts.append(f"{r['fit_profile']} tailoring matches your preferred silhouette precisely")
    elif s["fit_alignment"] >= 15:
        parts.append(f"{r['fit_profile']} cut is adjacent to your preference")
    if s["style_compatibility"] >= 18:
        parts.append(f"{r['style_profile']} aesthetic is well-suited to the request")
    if s["category_strength"] >= 13:
        parts.append(f"recognised strength in {req.item_type}")
    if s["consistency_quality"] >= 12:
        parts.append("consistent construction quality across the line")
    return "Selected for " + "; ".join(parts) + "."


# ------------------------------------------------------------------
# Seeding
# ------------------------------------------------------------------
async def seed_data():
    for r in RETAILERS_SEED:
        await db.retailers.update_one({"id": r["id"]}, {"$set": r}, upsert=True)
    for g in GUIDES_SEED:
        await db.guide_items.update_one({"id": g["id"]}, {"$set": g}, upsert=True)


# ------------------------------------------------------------------
# Auth helpers
# ------------------------------------------------------------------
async def _resolve_session_token(
    session_token_cookie: Optional[str],
    authorization: Optional[str],
) -> Optional[str]:
    if session_token_cookie:
        return session_token_cookie
    if authorization and authorization.startswith("Bearer "):
        return authorization[7:].strip()
    return None


async def _apply_expiry_sweep(user: Optional[dict]) -> Optional[dict]:
    """Persistently downgrade a user whose paid subscription has expired.
    Returns the possibly-updated user dict. Safe to call on every read."""
    if not user:
        return user
    tier = user.get("subscription_tier", "free")
    cpe = user.get("current_period_end")
    if tier in {"source", "pro"} and cpe:
        try:
            if isinstance(cpe, str):
                dt = datetime.fromisoformat(cpe.replace("Z", "+00:00"))
            else:
                dt = cpe
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            if dt < _now():
                await db.users.update_one(
                    {"user_id": user["user_id"]},
                    {"$set": {
                        "subscription_tier": "free",
                        "subscription_expired_at": _iso(),
                    }},
                )
                user["subscription_tier"] = "free"
                user["subscription_expired_at"] = _iso()
        except Exception:
            pass
    return user


async def get_current_user(
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> Optional[dict]:
    """Returns the authenticated user dict or None. Never raises."""
    token = await _resolve_session_token(session_token, authorization)
    if not token:
        return None
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < _now():
        return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return await _apply_expiry_sweep(user)


def _user_tier(user: Optional[dict]) -> str:
    if not user:
        return "free"
    tier = user.get("subscription_tier", "free")
    cpe = user.get("current_period_end")
    if tier in {"source", "pro"} and cpe:
        try:
            dt = datetime.fromisoformat(cpe)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            if dt < _now():
                return "free"
        except Exception:
            return "free"
    return tier


def _unlock_count(tier: str) -> int:
    return 5 if tier in {"source", "pro"} else 2


# ------------------------------------------------------------------
# Routes
# ------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "EWI Source API", "status": "operational"}


# ---------- Retailers & Guides ----------
@api_router.get("/retailers", response_model=List[Retailer])
async def list_retailers():
    return await db.retailers.find({}, {"_id": 0}).to_list(100)


@api_router.get("/retailers/{retailer_id}", response_model=Retailer)
async def get_retailer(retailer_id: str):
    row = await db.retailers.find_one({"id": retailer_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="Retailer not found")
    return row


@api_router.get("/guides", response_model=List[GuideItem])
async def list_guides():
    return await db.guide_items.find({}, {"_id": 0}).to_list(100)


@api_router.get("/guides/{guide_id}", response_model=GuideItem)
async def get_guide(guide_id: str):
    row = await db.guide_items.find_one({"id": guide_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="Guide item not found")
    return row


# ---------- Source search ----------
async def _run_source_search(req: SourceSearchRequest, user: Optional[dict]) -> SourceSearchResponse:
    retailers = await db.retailers.find({}, {"_id": 0}).to_list(100)
    scored = []
    for r in retailers:
        s = score_retailer(r, req)
        scored.append({
            "retailer": r,
            "score": s,
            "rationale": build_rationale(r, req, s),
        })
    scored.sort(key=lambda x: x["score"]["total"], reverse=True)
    top5 = scored[:5]

    tier = _user_tier(user)
    unlock = _unlock_count(tier)

    results = []
    for i, rec in enumerate(top5):
        is_locked = i >= unlock
        results.append({
            "retailer": rec["retailer"],
            "score": None if is_locked else rec["score"],
            "total_score": rec["score"]["total"],
            "rationale": None if is_locked else rec["rationale"],
            "locked": is_locked,
        })

    query_id = str(uuid.uuid4())
    await db.sourcing_queries.insert_one({
        "id": query_id,
        "query": req.model_dump(),
        "top_retailer_ids": [x["retailer"]["id"] for x in top5],
        "user_id": (user or {}).get("user_id"),
        "created_at": _iso(),
    })

    return SourceSearchResponse(
        query_id=query_id,
        tier=tier,
        unlocked_count=unlock,
        results=results,
    )


@api_router.post("/source/search", response_model=SourceSearchResponse)
async def source_search(
    req: SourceSearchRequest,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    return await _run_source_search(req, user)


@api_router.post("/source/guide/{guide_id}", response_model=SourceSearchResponse)
async def source_for_guide(
    guide_id: str,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    guide = await db.guide_items.find_one({"id": guide_id}, {"_id": 0})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide item not found")
    req = SourceSearchRequest(
        item_type=guide["category"],
        price_min=guide["price_min"],
        price_max=guide["price_max"],
        fit=guide["fit_target"],
        style=guide["style_target"],
    )
    user = await get_current_user(session_token, authorization)
    return await _run_source_search(req, user)


# ---------- Saved Sources (auth-aware) ----------
async def _effective_user_id(provided: Optional[str], user: Optional[dict]) -> str:
    if user:
        return user["user_id"]
    if provided:
        return provided
    raise HTTPException(status_code=400, detail="user_id required for anonymous access")


@api_router.post("/saved-sources", response_model=SavedSource)
async def save_source(
    req: SaveSourceRequest,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(req.user_id, user)
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": uid,
        "label": req.label,
        "query": req.query.model_dump(),
        "retailer_ids": req.retailer_ids,
        "created_at": _iso(),
    }
    await db.saved_sources.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/saved-sources", response_model=List[SavedSource])
async def list_saved_sources(
    user_id: Optional[str] = Query(default=None),
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(user_id, user)
    return await db.saved_sources.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api_router.delete("/saved-sources/{sid}")
async def delete_saved_source(
    sid: str,
    user_id: Optional[str] = Query(default=None),
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(user_id, user)
    res = await db.saved_sources.delete_one({"id": sid, "user_id": uid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# ---------- Bookmarks (auth-aware) ----------
@api_router.post("/bookmarks", response_model=Bookmark)
async def create_bookmark(
    req: BookmarkRequest,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(req.user_id, user)
    existing = await db.bookmarks.find_one(
        {"user_id": uid, "retailer_id": req.retailer_id}, {"_id": 0}
    )
    if existing:
        return existing
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": uid,
        "retailer_id": req.retailer_id,
        "created_at": _iso(),
    }
    await db.bookmarks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/bookmarks", response_model=List[Bookmark])
async def list_bookmarks(
    user_id: Optional[str] = Query(default=None),
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(user_id, user)
    return await db.bookmarks.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api_router.delete("/bookmarks/{bid}")
async def delete_bookmark(
    bid: str,
    user_id: Optional[str] = Query(default=None),
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    uid = await _effective_user_id(user_id, user)
    res = await db.bookmarks.delete_one({"id": bid, "user_id": uid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# ------------------------------------------------------------------
# AUTH — Emergent Google Auth
# REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
# ------------------------------------------------------------------
@api_router.post("/auth/session")
async def auth_session(req: SessionExchangeRequest, response: Response):
    """
    Exchange the Emergent session_id for a session_token, create/refresh the user,
    set httpOnly cookie, and optionally migrate anonymous data to the new user.
    """
    async with httpx.AsyncClient(timeout=15.0) as http:
        r = await http.get(
            EMERGENT_SESSION_ENDPOINT,
            headers={"X-Session-ID": req.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = r.json()
    email = data.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Session data missing email")

    # Upsert user
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": email,
            "name": data.get("name"),
            "picture": data.get("picture"),
            "subscription_tier": "free",
            "current_period_end": None,
            "stripe_customer_id": None,
            "created_at": _iso(),
        }
        await db.users.insert_one(dict(user))
    else:
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "name": data.get("name") or user.get("name"),
                "picture": data.get("picture") or user.get("picture"),
                "last_login_at": _iso(),
            }},
        )

    # Store session
    session_token = data.get("session_token")
    expires_at = _now() + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user["user_id"],
        "session_token": session_token,
        "expires_at": expires_at.isoformat(),
        "created_at": _iso(),
    })

    # Set httpOnly cookie (works for same-origin deployments)
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60,
    )

    # Migrate anonymous data if provided
    migrated = {"saved_sources": 0, "bookmarks": 0}
    anon = req.anonymous_user_id
    if anon and anon != user["user_id"]:
        ss = await db.saved_sources.update_many(
            {"user_id": anon}, {"$set": {"user_id": user["user_id"]}}
        )
        bk_existing_ids = {
            d["retailer_id"]
            for d in await db.bookmarks.find(
                {"user_id": user["user_id"]}, {"_id": 0, "retailer_id": 1}
            ).to_list(500)
        }
        anon_bks = await db.bookmarks.find({"user_id": anon}, {"_id": 0}).to_list(500)
        moved = 0
        for b in anon_bks:
            if b["retailer_id"] in bk_existing_ids:
                await db.bookmarks.delete_one({"id": b["id"]})
            else:
                await db.bookmarks.update_one({"id": b["id"]}, {"$set": {"user_id": user["user_id"]}})
                moved += 1
        migrated = {"saved_sources": ss.modified_count, "bookmarks": moved}

    user_doc = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    # Also return the token in the body so cross-origin frontends (which cannot
    # rely on cookies with CORS wildcard) can use Authorization: Bearer instead.
    return {"user": user_doc, "session_token": session_token, "migrated": migrated}


@api_router.get("/auth/me")
async def auth_me(
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


@api_router.post("/auth/logout")
async def auth_logout(
    response: Response,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    token = await _resolve_session_token(session_token, authorization)
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ---------- Subscription management ----------
@api_router.get("/subscription")
async def get_subscription(
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return {
        "tier": user.get("subscription_tier", "free"),
        "current_period_end": user.get("current_period_end"),
        "cancel_at_period_end": bool(user.get("cancel_at_period_end")),
        "subscription_expired_at": user.get("subscription_expired_at"),
    }


@api_router.post("/subscription/cancel")
async def cancel_subscription(
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    """Marks the subscription to not renew. User retains access until current_period_end."""
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    tier = user.get("subscription_tier", "free")
    if tier not in {"source", "pro"}:
        raise HTTPException(status_code=400, detail="No active paid subscription")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "cancel_at_period_end": True,
            "cancelled_at": _iso(),
        }},
    )
    return {"ok": True, "tier": tier, "access_until": user.get("current_period_end")}


@api_router.post("/subscription/reactivate")
async def reactivate_subscription(
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    if not user.get("cancel_at_period_end"):
        raise HTTPException(status_code=400, detail="Subscription is not scheduled to cancel")
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"cancel_at_period_end": False},
         "$unset": {"cancelled_at": ""}},
    )
    return {"ok": True}


# ------------------------------------------------------------------
# PAYMENTS — Stripe via emergentintegrations
# ------------------------------------------------------------------
def _get_stripe_checkout(request: Request) -> StripeCheckout:
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    return StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)


@api_router.post("/payments/checkout", response_model=CheckoutCreateResponse)
async def create_checkout(
    body: CheckoutCreateRequest,
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    pkg = SUBSCRIPTION_PACKAGES.get(body.package_id)
    if not pkg:
        raise HTTPException(status_code=400, detail="Invalid package_id")

    origin = body.origin_url.rstrip("/")
    success_url = f"{origin}/payment/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/pricing"

    stripe_checkout = _get_stripe_checkout(request)
    checkout_req = CheckoutSessionRequest(
        amount=float(pkg["price_usd"]),
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["user_id"],
            "email": user["email"],
            "package_id": body.package_id,
            "tier": pkg["tier"],
        },
    )
    session = await stripe_checkout.create_checkout_session(checkout_req)

    await db.payment_transactions.insert_one({
        "id": str(uuid.uuid4()),
        "session_id": session.session_id,
        "user_id": user["user_id"],
        "email": user["email"],
        "package_id": body.package_id,
        "tier": pkg["tier"],
        "amount": float(pkg["price_usd"]),
        "currency": "usd",
        "payment_status": "pending",
        "status": "initiated",
        "applied": False,
        "created_at": _iso(),
    })

    return CheckoutCreateResponse(url=session.url, session_id=session.session_id)


@api_router.get("/payments/status/{session_id}", response_model=PaymentStatusResponse)
async def checkout_status(
    session_id: str,
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
):
    user = await get_current_user(session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")

    tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not tx or tx.get("user_id") != user["user_id"]:
        raise HTTPException(status_code=404, detail="Transaction not found")

    stripe_checkout = _get_stripe_checkout(request)
    try:
        status_resp = await stripe_checkout.get_checkout_status(session_id)
    except Exception as e:
        # Stripe proxy may not yet persist a newly-created test session.
        # Return a safe "unknown/pending" response so the FE polling loop can retry.
        logger.warning(f"Stripe status lookup failed for {session_id}: {e}")
        return PaymentStatusResponse(
            session_id=session_id,
            payment_status="unknown",
            status="pending",
            tier=tx.get("tier"),
            applied=bool(tx.get("applied")),
        )

    # Update stored transaction status
    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {
            "payment_status": status_resp.payment_status,
            "status": status_resp.status,
            "updated_at": _iso(),
        }},
    )

    applied = bool(tx.get("applied"))
    tier = tx.get("tier")

    if status_resp.payment_status == "paid" and not applied:
        pkg = SUBSCRIPTION_PACKAGES[tx["package_id"]]
        period_end = _now() + timedelta(days=pkg["period_days"])
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "subscription_tier": pkg["tier"],
                "current_period_end": period_end.isoformat(),
            }},
        )
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"applied": True, "applied_at": _iso()}},
        )
        applied = True

    return PaymentStatusResponse(
        session_id=session_id,
        payment_status=status_resp.payment_status,
        status=status_resp.status,
        tier=tier,
        applied=applied,
    )


@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    signature = request.headers.get("Stripe-Signature", "")
    stripe_checkout = _get_stripe_checkout(request)
    try:
        event = await stripe_checkout.handle_webhook(body, signature)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Webhook error: {e}")

    session_id = event.session_id
    tx = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not tx:
        return {"ok": True}  # unknown but accept

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {
            "payment_status": event.payment_status,
            "webhook_event_type": event.event_type,
            "webhook_received_at": _iso(),
        }},
    )

    if event.payment_status == "paid" and not tx.get("applied"):
        pkg = SUBSCRIPTION_PACKAGES[tx["package_id"]]
        period_end = _now() + timedelta(days=pkg["period_days"])
        await db.users.update_one(
            {"user_id": tx["user_id"]},
            {"$set": {
                "subscription_tier": pkg["tier"],
                "current_period_end": period_end.isoformat(),
            }},
        )
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {"$set": {"applied": True, "applied_at": _iso()}},
        )

    return {"ok": True}


# ------------------------------------------------------------------
app.include_router(api_router)

# CORS: '*' + allow_credentials=True is spec-invalid; fall back to an origin regex so
# browsers still receive Access-Control-Allow-Credentials for cookie-based auth.
_cors_origins_env = os.environ.get('CORS_ORIGINS', '*').strip()
if _cors_origins_env == '*' or not _cors_origins_env:
    app.add_middleware(
        CORSMiddleware,
        allow_credentials=True,
        allow_origin_regex=".*",
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_credentials=True,
        allow_origins=_cors_origins_env.split(','),
        allow_methods=["*"],
        allow_headers=["*"],
    )

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    await seed_data()
    logger.info("EWI Source seed data initialised.")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
