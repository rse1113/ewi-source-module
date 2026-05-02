from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="EWI Source API")
api_router = APIRouter(prefix="/api")


# ------------------------------------------------------------------
# Utility
# ------------------------------------------------------------------
def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ------------------------------------------------------------------
# Models
# ------------------------------------------------------------------
class Retailer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    price_tier: str                 # "value" | "mid" | "premium" | "luxury"
    price_min: int
    price_max: int
    fit_profile: str                # "slim" | "tailored" | "relaxed"
    style_profile: str              # "classic" | "modern" | "minimalist"
    category_strengths: List[str]   # e.g. ["blazer","suit"]
    quality_score: int              # 0-100
    description: str


class GuideItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    category: str                   # blazer, suit, trousers, shirt, coat, shoes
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
    fit: str = "tailored"           # slim | tailored | relaxed
    style: Optional[str] = "classic"   # classic | modern | minimalist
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
    score: ScoreBreakdown
    rationale: str


class SourceSearchResponse(BaseModel):
    query_id: str
    results: List[RetailerRecommendation]


class SaveSourceRequest(BaseModel):
    user_id: str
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
    user_id: str
    retailer_id: str


class Bookmark(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    retailer_id: str
    created_at: str


# ------------------------------------------------------------------
# Seed Data
# ------------------------------------------------------------------
RETAILERS_SEED = [
    {
        "id": "suitsupply",
        "name": "SuitSupply",
        "price_tier": "premium",
        "price_min": 300,
        "price_max": 1200,
        "fit_profile": "slim",
        "style_profile": "modern",
        "category_strengths": ["suit", "blazer", "trousers", "shirt"],
        "quality_score": 88,
        "description": "Italian-inspired tailoring with consistent slim silhouettes and structured shoulders. A reference point for modern business attire."
    },
    {
        "id": "spier-mackay",
        "name": "Spier & Mackay",
        "price_tier": "mid",
        "price_min": 150,
        "price_max": 700,
        "fit_profile": "tailored",
        "style_profile": "classic",
        "category_strengths": ["suit", "blazer", "shirt", "trousers"],
        "quality_score": 84,
        "description": "Canadian tailor known for exceptional value on fully canvassed construction and refined classic proportions."
    },
    {
        "id": "todd-snyder",
        "name": "Todd Snyder",
        "price_tier": "premium",
        "price_min": 180,
        "price_max": 1500,
        "fit_profile": "tailored",
        "style_profile": "modern",
        "category_strengths": ["blazer", "trousers", "coat", "shirt"],
        "quality_score": 85,
        "description": "New York designer blending American heritage with modern executive sensibility and elevated fabrics."
    },
    {
        "id": "jcrew",
        "name": "J.Crew",
        "price_tier": "mid",
        "price_min": 80,
        "price_max": 500,
        "fit_profile": "tailored",
        "style_profile": "classic",
        "category_strengths": ["shirt", "trousers", "blazer", "coat"],
        "quality_score": 74,
        "description": "Accessible American classic with dependable cuts and a broad executive-appropriate catalog."
    },
    {
        "id": "banana-republic",
        "name": "Banana Republic",
        "price_tier": "mid",
        "price_min": 70,
        "price_max": 450,
        "fit_profile": "tailored",
        "style_profile": "modern",
        "category_strengths": ["trousers", "shirt", "blazer"],
        "quality_score": 70,
        "description": "Reliable office-appropriate staples with consistent modern tailoring and approachable pricing."
    },
    {
        "id": "cos",
        "name": "COS",
        "price_tier": "mid",
        "price_min": 80,
        "price_max": 400,
        "fit_profile": "relaxed",
        "style_profile": "minimalist",
        "category_strengths": ["coat", "shirt", "trousers"],
        "quality_score": 78,
        "description": "Scandinavian minimalism with architectural silhouettes; ideal for quiet, refined executive wardrobes."
    },
    {
        "id": "uniqlo",
        "name": "Uniqlo",
        "price_tier": "value",
        "price_min": 30,
        "price_max": 200,
        "fit_profile": "tailored",
        "style_profile": "minimalist",
        "category_strengths": ["shirt", "trousers"],
        "quality_score": 68,
        "description": "High-utility basics with technical fabrics. Exceptional floor layer value for structured wardrobes."
    },
    {
        "id": "ralph-lauren",
        "name": "Ralph Lauren",
        "price_tier": "premium",
        "price_min": 150,
        "price_max": 2500,
        "fit_profile": "tailored",
        "style_profile": "classic",
        "category_strengths": ["blazer", "shirt", "coat", "suit"],
        "quality_score": 86,
        "description": "Definitive American classic codes with a deep archive of refined executive pieces at varying price tiers."
    },
    {
        "id": "brooks-brothers",
        "name": "Brooks Brothers",
        "price_tier": "premium",
        "price_min": 120,
        "price_max": 2000,
        "fit_profile": "tailored",
        "style_profile": "classic",
        "category_strengths": ["shirt", "suit", "blazer"],
        "quality_score": 82,
        "description": "Heritage American tailoring with timeless, institutional executive proportions."
    },
    {
        "id": "zara",
        "name": "Zara",
        "price_tier": "value",
        "price_min": 30,
        "price_max": 250,
        "fit_profile": "slim",
        "style_profile": "modern",
        "category_strengths": ["blazer", "trousers", "coat"],
        "quality_score": 62,
        "description": "Fast moving modern silhouettes; useful for trend-aware accents though construction varies."
    },
]


GUIDES_SEED = [
    {
        "id": "executive-navy-suit",
        "title": "The Executive Navy Suit",
        "category": "suit",
        "subtitle": "Foundational boardroom cornerstone",
        "fit_target": "tailored",
        "style_target": "classic",
        "price_min": 400,
        "price_max": 1500,
        "notes": "Mid-weight wool, clean peak or notch lapel, minimal waist suppression. The single most leveraged garment in the executive wardrobe."
    },
    {
        "id": "unstructured-blazer",
        "title": "The Unstructured Blazer",
        "category": "blazer",
        "subtitle": "Refined presence without formality",
        "fit_target": "tailored",
        "style_target": "modern",
        "price_min": 250,
        "price_max": 900,
        "notes": "Soft shoulder, partially lined, wool-linen or hopsack. Bridges boardrooms and travel with equal authority."
    },
    {
        "id": "charcoal-trousers",
        "title": "Charcoal Worsted Trousers",
        "category": "trousers",
        "subtitle": "The quiet workhorse",
        "fit_target": "tailored",
        "style_target": "classic",
        "price_min": 120,
        "price_max": 450,
        "notes": "Flat-front, clean break, wool worsted. Pairs with nearly every blazer in a structured wardrobe."
    },
    {
        "id": "white-oxford-shirt",
        "title": "The White Oxford",
        "category": "shirt",
        "subtitle": "Unshakeable daily foundation",
        "fit_target": "tailored",
        "style_target": "classic",
        "price_min": 60,
        "price_max": 250,
        "notes": "Clean collar architecture, mother-of-pearl buttons, 100% cotton. Ten is rarely too many."
    },
    {
        "id": "camel-overcoat",
        "title": "The Camel Overcoat",
        "category": "coat",
        "subtitle": "Signature outer layer",
        "fit_target": "tailored",
        "style_target": "classic",
        "price_min": 400,
        "price_max": 2500,
        "notes": "Wool-cashmere blend, knee-length, notch lapel. Worn over every tailored garment in cooler months."
    },
    {
        "id": "black-derby-shoes",
        "title": "Black Leather Derby",
        "category": "shoes",
        "subtitle": "Quiet authority underfoot",
        "fit_target": "tailored",
        "style_target": "classic",
        "price_min": 200,
        "price_max": 1200,
        "notes": "Polished calfskin, Goodyear welted. Defaults beautifully across suits and tailored separates."
    },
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
    # A. Price Match (0-25) — overlap between user budget and retailer band.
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
        # no overlap — penalize by distance
        gap = r["price_min"] - u_hi if r["price_min"] > u_hi else u_lo - r["price_max"]
        user_span = max(u_hi - u_lo, 1)
        penalty = min(gap / user_span, 1.0)
        price_match = max(0, int(round(8 * (1 - penalty))))

    # B. Fit Alignment (0-25)
    fit_alignment = FIT_NEIGHBORS.get(req.fit, {}).get(r["fit_profile"], 12)

    # C. Style Compatibility (0-20)
    style_req = (req.style or "classic").lower()
    style_compatibility = STYLE_NEIGHBORS.get(style_req, {}).get(r["style_profile"], 12)

    # D. Category Strength (0-15)
    cat = (req.item_type or "").lower().strip()
    if cat in r["category_strengths"]:
        idx = r["category_strengths"].index(cat)
        category_strength = 15 if idx == 0 else (13 if idx == 1 else 11)
    else:
        category_strength = 6

    # E. Consistency & Quality (0-15)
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
    strengths = []
    if s["price_match"] >= 20:
        strengths.append(f"price band (${r['price_min']}–${r['price_max']}) aligns cleanly with your budget")
    elif s["price_match"] >= 12:
        strengths.append("price positioning overlaps with your target")
    else:
        strengths.append("price sits outside your target band")

    if s["fit_alignment"] >= 22:
        strengths.append(f"{r['fit_profile']} tailoring matches your preferred silhouette precisely")
    elif s["fit_alignment"] >= 15:
        strengths.append(f"{r['fit_profile']} cut is adjacent to your preference")

    if s["style_compatibility"] >= 18:
        strengths.append(f"{r['style_profile']} aesthetic is well-suited to the request")

    if s["category_strength"] >= 13:
        strengths.append(f"recognised strength in {req.item_type}")

    if s["consistency_quality"] >= 12:
        strengths.append("consistent construction quality across the line")

    return "Selected for " + "; ".join(strengths) + "."


# ------------------------------------------------------------------
# Seed on startup
# ------------------------------------------------------------------
async def seed_data():
    for r in RETAILERS_SEED:
        await db.retailers.update_one({"id": r["id"]}, {"$set": r}, upsert=True)
    for g in GUIDES_SEED:
        await db.guide_items.update_one({"id": g["id"]}, {"$set": g}, upsert=True)


# ------------------------------------------------------------------
# Routes
# ------------------------------------------------------------------
@api_router.get("/")
async def root():
    return {"message": "EWI Source API", "status": "operational"}


@api_router.get("/retailers", response_model=List[Retailer])
async def list_retailers():
    rows = await db.retailers.find({}, {"_id": 0}).to_list(100)
    return rows


@api_router.get("/retailers/{retailer_id}", response_model=Retailer)
async def get_retailer(retailer_id: str):
    row = await db.retailers.find_one({"id": retailer_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="Retailer not found")
    return row


@api_router.get("/guides", response_model=List[GuideItem])
async def list_guides():
    rows = await db.guide_items.find({}, {"_id": 0}).to_list(100)
    return rows


@api_router.get("/guides/{guide_id}", response_model=GuideItem)
async def get_guide(guide_id: str):
    row = await db.guide_items.find_one({"id": guide_id}, {"_id": 0})
    if not row:
        raise HTTPException(status_code=404, detail="Guide item not found")
    return row


@api_router.post("/source/search", response_model=SourceSearchResponse)
async def source_search(req: SourceSearchRequest):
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

    query_id = str(uuid.uuid4())
    await db.sourcing_queries.insert_one({
        "id": query_id,
        "query": req.model_dump(),
        "top_retailer_ids": [x["retailer"]["id"] for x in scored[:5]],
        "created_at": _now_iso(),
    })

    return {"query_id": query_id, "results": scored}


@api_router.post("/source/guide/{guide_id}", response_model=SourceSearchResponse)
async def source_for_guide(guide_id: str):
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
    return await source_search(req)


# --------- Saved Sources ---------
@api_router.post("/saved-sources", response_model=SavedSource)
async def save_source(req: SaveSourceRequest):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "label": req.label,
        "query": req.query.model_dump(),
        "retailer_ids": req.retailer_ids,
        "created_at": _now_iso(),
    }
    await db.saved_sources.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/saved-sources", response_model=List[SavedSource])
async def list_saved_sources(user_id: str = Query(...)):
    rows = await db.saved_sources.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return rows


@api_router.delete("/saved-sources/{sid}")
async def delete_saved_source(sid: str, user_id: str = Query(...)):
    res = await db.saved_sources.delete_one({"id": sid, "user_id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# --------- Bookmarks ---------
@api_router.post("/bookmarks", response_model=Bookmark)
async def create_bookmark(req: BookmarkRequest):
    existing = await db.bookmarks.find_one(
        {"user_id": req.user_id, "retailer_id": req.retailer_id}, {"_id": 0}
    )
    if existing:
        return existing
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": req.user_id,
        "retailer_id": req.retailer_id,
        "created_at": _now_iso(),
    }
    await db.bookmarks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.get("/bookmarks", response_model=List[Bookmark])
async def list_bookmarks(user_id: str = Query(...)):
    rows = await db.bookmarks.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return rows


@api_router.delete("/bookmarks/{bid}")
async def delete_bookmark(bid: str, user_id: str = Query(...)):
    res = await db.bookmarks.delete_one({"id": bid, "user_id": user_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# Mount router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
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
