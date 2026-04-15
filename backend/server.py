import os
from dotenv import load_dotenv, dotenv_values

# Load .env first
load_dotenv()

# Override system-level STRIPE_API_KEY with .env value
# (Kubernetes pods may inject sk_test_emergent as a system env var)
_env_file_values = dotenv_values()
for _key in ("STRIPE_API_KEY",):
    if _env_file_values.get(_key):
        os.environ[_key] = _env_file_values[_key]

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, File, UploadFile, Query, Header
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import logging
import json
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import secrets
from bson import ObjectId
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration
import stripe as stripe_sdk
import base64
import requests

# Configure Stripe API key at module level
stripe_sdk.api_key = os.environ.get("STRIPE_API_KEY", "")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

ROOT_DIR = Path(__file__).parent

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Object Storage Configuration
STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
APP_NAME = "ewi-wardrobe"
storage_key = None

def init_storage():
    """Initialize object storage - call once at startup"""
    global storage_key
    if storage_key:
        return storage_key
    emergent_key = os.environ.get("EMERGENT_LLM_KEY")
    if not emergent_key:
        logger.warning("EMERGENT_LLM_KEY not set - storage disabled")
        return None
    try:
        resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": emergent_key}, timeout=30)
        resp.raise_for_status()
        storage_key = resp.json()["storage_key"]
        logger.info("Object storage initialized successfully")
        return storage_key
    except Exception as e:
        logger.error(f"Failed to initialize storage: {e}")
        return None

def put_object(path: str, data: bytes, content_type: str) -> dict:
    """Upload file to object storage"""
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage not available")
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120
    )
    resp.raise_for_status()
    return resp.json()

def get_object(path: str) -> tuple:
    """Download file from object storage"""
    key = init_storage()
    if not key:
        raise HTTPException(status_code=503, detail="Storage not available")
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")

MIME_TYPES = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp"
}

# JWT Configuration
JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(minutes=60), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        user["subscription_tier"] = get_user_subscription_tier(user)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Create the main app
app = FastAPI(title="Executive Wardrobe Intelligence")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============== Pydantic Models ==============

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    created_at: datetime

class WardrobeGuideInput(BaseModel):
    industry: str
    seniority_level: str
    geography: str
    dress_culture: str
    body_type: str
    skin_tone: str
    daily_activities: List[str]
    personal_preferences: str

class OutfitInput(BaseModel):
    occasion: str
    weather: str
    dress_code_level: str
    formality: int = Field(ge=1, le=10)
    color_preference: Optional[str] = None

class WardrobeGuideResponse(BaseModel):
    id: str
    user_id: str
    input_data: dict
    guide_content: dict
    created_at: datetime

class OutfitResponse(BaseModel):
    id: str
    user_id: str
    input_data: dict
    outfit_content: dict
    created_at: datetime

class UserPreferencesUpdate(BaseModel):
    name: Optional[str] = None
    temp_unit: Optional[str] = None  # 'C' or 'F'
    default_formality: Optional[int] = None
    default_dress_code: Optional[str] = None

class ClosetItemCreate(BaseModel):
    name: str
    item_type: str  # suit, shirt, trousers, shoes, accessories, outerwear
    color: str
    formality: int = Field(ge=1, le=10)
    season: Optional[str] = None  # summer, winter, all-season
    brand: Optional[str] = None
    notes: Optional[str] = None

class ClosetItemUpdate(BaseModel):
    name: Optional[str] = None
    item_type: Optional[str] = None
    color: Optional[str] = None
    formality: Optional[int] = None
    season: Optional[str] = None
    brand: Optional[str] = None
    notes: Optional[str] = None

# ============== Subscription Configuration ==============

SUBSCRIPTION_PACKAGES = {
    "individual_monthly": {
        "name": "Individual Monthly",
        "tier": "individual",
        "billing": "monthly",
        "amount": 19.99,
        "currency": "usd",
        "display_price": "$19.99/mo"
    },
    "individual_annual": {
        "name": "Individual Annual",
        "tier": "individual",
        "billing": "annual",
        "amount": 199.99,
        "currency": "usd",
        "display_price": "$199.99/yr"
    },
    "corporate_monthly": {
        "name": "Corporate Monthly",
        "tier": "corporate",
        "billing": "monthly",
        "amount": 49.99,
        "currency": "usd",
        "display_price": "$49.99/mo"
    },
    "corporate_annual": {
        "name": "Corporate Annual",
        "tier": "corporate",
        "billing": "annual",
        "amount": 499.99,
        "currency": "usd",
        "display_price": "$499.99/yr"
    }
}

def get_user_subscription_tier(user: dict) -> str:
    """Get the user's active subscription tier: 'free', 'individual', or 'corporate'"""
    sub = user.get("subscription", {})
    if not sub or sub.get("status") not in ("active", "trial"):
        return "free"
    # Check expiry
    expires_at = sub.get("expires_at")
    if expires_at:
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
        if expires_at < datetime.now(timezone.utc):
            return "free"
    return sub.get("tier", "free")

def get_trial_days_remaining(user: dict) -> int:
    """Get remaining trial days, 0 if not on trial or expired"""
    sub = user.get("subscription", {})
    if sub.get("status") != "trial":
        return 0
    expires_at = sub.get("expires_at")
    if not expires_at:
        return 0
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at.replace("Z", "+00:00"))
    remaining = (expires_at - datetime.now(timezone.utc)).days
    return max(0, remaining)

TIER_FEATURES = {
    "free": ["quick_outfit"],
    "individual": ["quick_outfit", "wardrobe_generator", "outfit_engine", "digital_closet", "pdf_export", "outfit_images"],
    "corporate": ["quick_outfit", "wardrobe_generator", "outfit_engine", "digital_closet", "pdf_export", "outfit_images", "white_label", "crm"]
}

class SubscriptionCheckoutRequest(BaseModel):
    package_id: str
    origin_url: str

# ============== Auth Endpoints ==============

@api_router.post("/auth/register")
async def register(input: UserRegister, response: Response):
    email = input.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(input.password)
    trial_expires = datetime.now(timezone.utc) + timedelta(days=7)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "name": input.name,
        "role": "user",
        "subscription": {
            "tier": "individual",
            "billing": "trial",
            "status": "trial",
            "activated_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": trial_expires.isoformat()
        },
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": email, "name": input.name, "role": "user", "subscription_tier": "individual", "access_token": access_token, "refresh_token": refresh_token}

@api_router.post("/auth/login")
async def login(input: UserLogin, response: Response, request: Request):
    email = input.email.lower()
    identifier = f"{request.client.host}:{email}"
    
    # Check brute force
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        lockout_time = attempt.get("last_attempt", datetime.now(timezone.utc))
        if datetime.now(timezone.utc) - lockout_time < timedelta(minutes=15):
            raise HTTPException(status_code=429, detail="Too many login attempts. Try again in 15 minutes.")
        else:
            await db.login_attempts.delete_one({"identifier": identifier})
    
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(input.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"last_attempt": datetime.now(timezone.utc)}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": user["email"], "name": user["name"], "role": user["role"], "subscription_tier": get_user_subscription_tier(user), "access_token": access_token, "refresh_token": refresh_token}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="refresh_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    refresh = request.cookies.get("refresh_token")
    if not refresh:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            refresh = auth_header[7:]
    if not refresh:
        body = await request.body()
        if body:
            try:
                data = json.loads(body)
                refresh = data.get("refresh_token")
            except Exception:
                pass
    if not refresh:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(refresh, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        access_token = create_access_token(str(user["_id"]), user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="lax", max_age=3600, path="/")
        return {"message": "Token refreshed", "access_token": access_token}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# ============== User Profile Endpoints ==============

@api_router.get("/user/profile")
async def get_user_profile(user: dict = Depends(get_current_user)):
    """Get user profile with preferences"""
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    preferences = user_doc.get("preferences", {})
    return {
        "id": str(user_doc["_id"]),
        "email": user_doc["email"],
        "name": user_doc["name"],
        "role": user_doc["role"],
        "subscription_tier": get_user_subscription_tier(user_doc),
        "subscription": user_doc.get("subscription", {}),
        "preferences": {
            "temp_unit": preferences.get("temp_unit", "C"),
            "default_formality": preferences.get("default_formality", 7),
            "default_dress_code": preferences.get("default_dress_code", "Business Professional")
        },
        "created_at": user_doc["created_at"].isoformat() if isinstance(user_doc["created_at"], datetime) else user_doc["created_at"]
    }

@api_router.put("/user/profile")
async def update_user_profile(updates: UserPreferencesUpdate, user: dict = Depends(get_current_user)):
    """Update user profile and preferences"""
    update_doc = {}
    
    if updates.name:
        update_doc["name"] = updates.name
    
    preferences_updates = {}
    if updates.temp_unit and updates.temp_unit in ["C", "F"]:
        preferences_updates["preferences.temp_unit"] = updates.temp_unit
    if updates.default_formality and 1 <= updates.default_formality <= 10:
        preferences_updates["preferences.default_formality"] = updates.default_formality
    if updates.default_dress_code:
        preferences_updates["preferences.default_dress_code"] = updates.default_dress_code
    
    if update_doc or preferences_updates:
        await db.users.update_one(
            {"_id": ObjectId(user["_id"])},
            {"$set": {**update_doc, **preferences_updates}}
        )
    
    return await get_user_profile(user)

# ============== Digital Closet Endpoints ==============

@api_router.post("/closet/items")
async def create_closet_item(
    item: ClosetItemCreate,
    user: dict = Depends(get_current_user)
):
    """Create a new closet item"""
    item_doc = {
        "user_id": user["_id"],
        "name": item.name,
        "item_type": item.item_type,
        "color": item.color,
        "formality": item.formality,
        "season": item.season or "all-season",
        "brand": item.brand,
        "notes": item.notes,
        "image_path": None,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.closet_items.insert_one(item_doc)
    
    return {
        "id": str(result.inserted_id),
        **{k: v for k, v in item_doc.items() if k != "_id" and k != "user_id"},
        "created_at": item_doc["created_at"].isoformat()
    }

@api_router.post("/closet/items/{item_id}/image")
async def upload_closet_item_image(
    item_id: str,
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user)
):
    """Upload an image for a closet item"""
    try:
        oid = ObjectId(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Item not found")
    
    item = await db.closet_items.find_one({"_id": oid, "user_id": user["_id"]})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Validate file type
    ext = file.filename.split(".")[-1].lower() if "." in file.filename else ""
    if ext not in MIME_TYPES:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: jpg, jpeg, png, gif, webp")
    
    # Upload to storage
    path = f"{APP_NAME}/closet/{user['_id']}/{uuid.uuid4()}.{ext}"
    data = await file.read()
    
    if len(data) > 5 * 1024 * 1024:  # 5MB limit
        raise HTTPException(status_code=400, detail="File too large. Max 5MB")
    
    result = put_object(path, data, MIME_TYPES[ext])
    
    # Update item with image path
    await db.closet_items.update_one(
        {"_id": oid},
        {"$set": {"image_path": result["path"]}}
    )
    
    return {"image_path": result["path"]}

@api_router.get("/closet/items/{item_id}/image")
async def get_closet_item_image(
    item_id: str,
    user: dict = Depends(get_current_user)
):
    """Get image for a closet item"""
    try:
        oid = ObjectId(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Item not found")
    
    item = await db.closet_items.find_one({"_id": oid, "user_id": user["_id"]})
    if not item or not item.get("image_path"):
        raise HTTPException(status_code=404, detail="Image not found")
    
    data, content_type = get_object(item["image_path"])
    return Response(content=data, media_type=content_type)

@api_router.get("/closet/items")
async def get_closet_items(
    item_type: Optional[str] = None,
    color: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    """Get all closet items for user, optionally filtered"""
    query = {"user_id": user["_id"]}
    if item_type:
        query["item_type"] = item_type
    if color:
        query["color"] = {"$regex": color, "$options": "i"}
    
    items = await db.closet_items.find(query).sort("created_at", -1).to_list(500)
    
    return [{
        "id": str(item["_id"]),
        "name": item["name"],
        "item_type": item["item_type"],
        "color": item["color"],
        "formality": item["formality"],
        "season": item.get("season", "all-season"),
        "brand": item.get("brand"),
        "notes": item.get("notes"),
        "has_image": bool(item.get("image_path")),
        "created_at": item["created_at"].isoformat() if isinstance(item["created_at"], datetime) else item["created_at"]
    } for item in items]

@api_router.get("/closet/items/{item_id}")
async def get_closet_item(item_id: str, user: dict = Depends(get_current_user)):
    """Get a single closet item"""
    try:
        oid = ObjectId(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Item not found")
    
    item = await db.closet_items.find_one({"_id": oid, "user_id": user["_id"]})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    return {
        "id": str(item["_id"]),
        "name": item["name"],
        "item_type": item["item_type"],
        "color": item["color"],
        "formality": item["formality"],
        "season": item.get("season", "all-season"),
        "brand": item.get("brand"),
        "notes": item.get("notes"),
        "has_image": bool(item.get("image_path")),
        "created_at": item["created_at"].isoformat() if isinstance(item["created_at"], datetime) else item["created_at"]
    }

@api_router.put("/closet/items/{item_id}")
async def update_closet_item(
    item_id: str,
    updates: ClosetItemUpdate,
    user: dict = Depends(get_current_user)
):
    """Update a closet item"""
    try:
        oid = ObjectId(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Item not found")
    
    item = await db.closet_items.find_one({"_id": oid, "user_id": user["_id"]})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    update_doc = {}
    for field, value in updates.model_dump(exclude_none=True).items():
        update_doc[field] = value
    
    if update_doc:
        await db.closet_items.update_one({"_id": oid}, {"$set": update_doc})
    
    return await get_closet_item(item_id, user)

@api_router.delete("/closet/items/{item_id}")
async def delete_closet_item(item_id: str, user: dict = Depends(get_current_user)):
    """Delete a closet item"""
    try:
        oid = ObjectId(item_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Item not found")
    
    result = await db.closet_items.delete_one({"_id": oid, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Item not found")
    
    return {"message": "Item deleted"}

@api_router.get("/closet/stats")
async def get_closet_stats(user: dict = Depends(get_current_user)):
    """Get closet statistics"""
    pipeline = [
        {"$match": {"user_id": user["_id"]}},
        {"$group": {"_id": "$item_type", "count": {"$sum": 1}}}
    ]
    type_counts = await db.closet_items.aggregate(pipeline).to_list(100)
    
    total = await db.closet_items.count_documents({"user_id": user["_id"]})
    
    return {
        "total_items": total,
        "by_type": {item["_id"]: item["count"] for item in type_counts}
    }

# ============== AI Generation ==============

async def generate_wardrobe_guide(input_data: WardrobeGuideInput) -> dict:
    """Generate a comprehensive wardrobe guide using GPT-5.2"""
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    
    chat = LlmChat(
        api_key=api_key,
        session_id=f"wardrobe-{uuid.uuid4()}",
        system_message="""You are an elite executive wardrobe consultant with expertise in corporate dress codes, executive presence, and professional image optimization. You advise Fortune 500 executives, senior partners at top law firms, and managing directors at investment banks.

Your recommendations must be:
- Timeless and authoritative
- Focused on executive presence and credibility
- Prioritizing quality over quantity
- Emphasizing neutral color dominance and precise tailoring
- Never trendy, flashy, or fast-fashion oriented

Respond ONLY with valid JSON, no markdown or extra text."""
    ).with_model("openai", "gpt-5.2")
    
    prompt = f"""Create a comprehensive executive wardrobe guide for the following professional:

**Profile:**
- Industry: {input_data.industry}
- Seniority: {input_data.seniority_level}
- Location: {input_data.geography}
- Dress Culture: {input_data.dress_culture}
- Body Type: {input_data.body_type}
- Skin Tone: {input_data.skin_tone}
- Daily Activities: {', '.join(input_data.daily_activities)}
- Style Preferences: {input_data.personal_preferences}

Return a JSON object with this exact structure:
{{
    "title": "The Executive Wardrobe System",
    "core_wardrobe": {{
        "suits": ["item1", "item2"],
        "shirts": ["item1", "item2"],
        "trousers": ["item1", "item2"],
        "shoes": ["item1", "item2"],
        "outerwear": ["item1", "item2"],
        "accessories": ["item1", "item2"]
    }},
    "color_palette": {{
        "primary": ["color1", "color2"],
        "secondary": ["color1", "color2"],
        "accent": ["color1"]
    }},
    "fabric_recommendations": {{
        "summer": ["fabric1", "fabric2"],
        "winter": ["fabric1", "fabric2"],
        "year_round": ["fabric1", "fabric2"]
    }},
    "fit_standards": ["standard1", "standard2"],
    "do_rules": ["rule1", "rule2"],
    "dont_rules": ["rule1", "rule2"],
    "outfit_formulas": [
        {{"name": "formula1", "components": ["item1", "item2"]}},
        {{"name": "formula2", "components": ["item1", "item2"]}}
    ],
    "occasions": {{
        "boardroom": {{"outfit": "description", "notes": "notes"}},
        "client_meetings": {{"outfit": "description", "notes": "notes"}},
        "travel_days": {{"outfit": "description", "notes": "notes"}},
        "casual_executive": {{"outfit": "description", "notes": "notes"}}
    }},
    "grooming_standards": ["standard1", "standard2"]
}}"""
    
    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    try:
        # Clean the response - remove markdown code blocks if present
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
        return json.loads(cleaned)
    except json.JSONDecodeError:
        logger.error(f"Failed to parse AI response: {response}")
        return {"error": "Failed to generate guide", "raw_response": response[:500]}

async def generate_outfit(input_data: OutfitInput) -> dict:
    """Generate a single outfit recommendation using GPT-5.2"""
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    
    chat = LlmChat(
        api_key=api_key,
        session_id=f"outfit-{uuid.uuid4()}",
        system_message="""You are an elite executive wardrobe consultant. You provide precise, authoritative outfit recommendations for high-level professionals.

Your recommendations must be:
- Timeless and professional
- Appropriate for the occasion and formality level
- Color-coordinated with clear logic
- Emphasizing executive presence

Respond ONLY with valid JSON, no markdown or extra text."""
    ).with_model("openai", "gpt-5.2")
    
    prompt = f"""Generate a complete outfit for the following context:

**Context:**
- Occasion: {input_data.occasion}
- Weather: {input_data.weather}
- Dress Code: {input_data.dress_code_level}
- Formality Level: {input_data.formality}/10
- Color Preference: {input_data.color_preference or "No preference"}

Return a JSON object with this exact structure:
{{
    "outfit": {{
        "shirt": {{"item": "description", "color": "color"}},
        "trousers": {{"item": "description", "color": "color"}},
        "jacket": {{"item": "description", "color": "color"}},
        "shoes": {{"item": "description", "color": "color"}},
        "belt": {{"item": "description", "color": "color"}},
        "accessories": [{{"item": "description", "notes": "notes"}}],
        "outerwear": {{"item": "description or null if not needed", "color": "color"}}
    }},
    "color_logic": "Brief explanation of color coordination",
    "fit_notes": "Key fit considerations",
    "why_it_works": "Brief explanation of why this outfit is appropriate",
    "upgrade_suggestions": ["suggestion1", "suggestion2"]
}}"""
    
    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    try:
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
        return json.loads(cleaned)
    except json.JSONDecodeError:
        logger.error(f"Failed to parse AI response: {response}")
        return {"error": "Failed to generate outfit", "raw_response": response[:500]}

async def generate_outfit_image(outfit_content: dict) -> Optional[str]:
    """Generate an outfit visualization image using GPT Image 1"""
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        return None
    
    try:
        outfit = outfit_content.get("outfit", {})
        
        # Build description from outfit items
        items = []
        if outfit.get("shirt") and outfit["shirt"].get("item"):
            items.append(f"{outfit['shirt'].get('color', '')} {outfit['shirt']['item']}")
        if outfit.get("trousers") and outfit["trousers"].get("item"):
            items.append(f"{outfit['trousers'].get('color', '')} {outfit['trousers']['item']}")
        if outfit.get("jacket") and outfit["jacket"].get("item") and outfit["jacket"]["item"] != "null":
            items.append(f"{outfit['jacket'].get('color', '')} {outfit['jacket']['item']}")
        if outfit.get("shoes") and outfit["shoes"].get("item"):
            items.append(f"{outfit['shoes'].get('color', '')} {outfit['shoes']['item']}")
        
        outfit_desc = ", ".join(items)
        
        prompt = f"""Professional fashion photography of a complete men's executive outfit laid flat on a dark charcoal marble surface, shot from above. The outfit includes: {outfit_desc}. Minimalist luxury aesthetic, high-end editorial style, soft studio lighting, no mannequin or person, items arranged elegantly with space between them, dark moody background, magazine quality, 4K detail."""
        
        image_gen = OpenAIImageGeneration(api_key=api_key)
        images = await image_gen.generate_images(
            prompt=prompt,
            model="gpt-image-1",
            number_of_images=1
        )
        
        if images and len(images) > 0:
            image_base64 = base64.b64encode(images[0]).decode('utf-8')
            return image_base64
        return None
    except Exception as e:
        logger.error(f"Failed to generate outfit image: {e}")
        return None

# ============== Wardrobe Guide Endpoints ==============

@api_router.post("/wardrobe/generate")
async def create_wardrobe_guide(input_data: WardrobeGuideInput, user: dict = Depends(get_current_user)):
    guide_content = await generate_wardrobe_guide(input_data)
    
    guide_doc = {
        "user_id": user["_id"],
        "input_data": input_data.model_dump(),
        "guide_content": guide_content,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.wardrobe_guides.insert_one(guide_doc)
    
    return {
        "id": str(result.inserted_id),
        "user_id": user["_id"],
        "input_data": input_data.model_dump(),
        "guide_content": guide_content,
        "created_at": guide_doc["created_at"].isoformat()
    }

@api_router.get("/wardrobe/guides")
async def get_user_guides(user: dict = Depends(get_current_user)):
    guides = await db.wardrobe_guides.find({"user_id": user["_id"]}, {"_id": 1, "input_data": 1, "created_at": 1}).sort("created_at", -1).to_list(100)
    return [{
        "id": str(g["_id"]),
        "input_data": g["input_data"],
        "created_at": g["created_at"].isoformat() if isinstance(g["created_at"], datetime) else g["created_at"]
    } for g in guides]

@api_router.get("/wardrobe/guides/{guide_id}")
async def get_guide(guide_id: str, user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")
    guide = await db.wardrobe_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")
    return {
        "id": str(guide["_id"]),
        "user_id": guide["user_id"],
        "input_data": guide["input_data"],
        "guide_content": guide["guide_content"],
        "created_at": guide["created_at"].isoformat() if isinstance(guide["created_at"], datetime) else guide["created_at"]
    }

@api_router.delete("/wardrobe/guides/{guide_id}")
async def delete_guide(guide_id: str, user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")
    result = await db.wardrobe_guides.delete_one({"_id": oid, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Guide not found")
    return {"message": "Guide deleted"}

# ============== Outfit Endpoints ==============

@api_router.post("/outfit/generate")
async def create_outfit(input_data: OutfitInput, user: dict = Depends(get_current_user)):
    outfit_content = await generate_outfit(input_data)
    
    # Generate outfit visualization image
    outfit_image = await generate_outfit_image(outfit_content)
    
    outfit_doc = {
        "user_id": user["_id"],
        "input_data": input_data.model_dump(),
        "outfit_content": outfit_content,
        "outfit_image": outfit_image,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.outfits.insert_one(outfit_doc)
    
    return {
        "id": str(result.inserted_id),
        "user_id": user["_id"],
        "input_data": input_data.model_dump(),
        "outfit_content": outfit_content,
        "outfit_image": outfit_image,
        "created_at": outfit_doc["created_at"].isoformat()
    }

@api_router.get("/outfit/history")
async def get_outfit_history(user: dict = Depends(get_current_user)):
    outfits = await db.outfits.find({"user_id": user["_id"]}, {"_id": 1, "input_data": 1, "created_at": 1}).sort("created_at", -1).to_list(100)
    return [{
        "id": str(o["_id"]),
        "input_data": o["input_data"],
        "created_at": o["created_at"].isoformat() if isinstance(o["created_at"], datetime) else o["created_at"]
    } for o in outfits]

@api_router.get("/outfit/{outfit_id}")
async def get_outfit(outfit_id: str, user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(outfit_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Outfit not found")
    outfit = await db.outfits.find_one({"_id": oid, "user_id": user["_id"]})
    if not outfit:
        raise HTTPException(status_code=404, detail="Outfit not found")
    return {
        "id": str(outfit["_id"]),
        "user_id": outfit["user_id"],
        "input_data": outfit["input_data"],
        "outfit_content": outfit["outfit_content"],
        "outfit_image": outfit.get("outfit_image"),
        "created_at": outfit["created_at"].isoformat() if isinstance(outfit["created_at"], datetime) else outfit["created_at"]
    }

# Endpoint to regenerate image for existing outfit
@api_router.post("/outfit/{outfit_id}/regenerate-image")
async def regenerate_outfit_image(outfit_id: str, user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(outfit_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Outfit not found")
    outfit = await db.outfits.find_one({"_id": oid, "user_id": user["_id"]})
    if not outfit:
        raise HTTPException(status_code=404, detail="Outfit not found")
    
    # Generate new image
    outfit_image = await generate_outfit_image(outfit["outfit_content"])
    
    # Update in database
    await db.outfits.update_one(
        {"_id": oid},
        {"$set": {"outfit_image": outfit_image}}
    )
    
    return {"outfit_image": outfit_image}

# ============== Subscription Endpoints ==============

@api_router.post("/subscriptions/checkout")
async def create_subscription_checkout(
    req: SubscriptionCheckoutRequest,
    request: Request,
    user: dict = Depends(get_current_user)
):
    """Create a Stripe checkout session for a subscription package"""
    package = SUBSCRIPTION_PACKAGES.get(req.package_id)
    if not package:
        raise HTTPException(status_code=400, detail="Invalid package")

    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Payment service not configured")

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}api/webhook/stripe"

    # Initialize Stripe with the API key directly
    stripe_sdk.api_key = api_key

    origin = req.origin_url.rstrip("/")
    success_url = f"{origin}/subscription/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/pricing"

    metadata = {
        "user_id": user["_id"],
        "user_email": user["email"],
        "package_id": req.package_id,
        "tier": package["tier"],
        "billing": package["billing"],
        "webhook_url": webhook_url
    }

    amount_in_cents = round(float(package["amount"]) * 100)
    try:
        session = stripe_sdk.checkout.Session.create(
            line_items=[{
                "price_data": {
                    "currency": package["currency"],
                    "product_data": {"name": package["name"]},
                    "unit_amount": amount_in_cents,
                },
                "quantity": 1,
            }],
            mode="payment",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata=metadata,
            allow_promotion_codes=True,
        )
    except stripe_sdk.error.StripeError as e:
        logger.error(f"Stripe checkout error: {e}")
        raise HTTPException(status_code=502, detail=f"Payment service error: {str(e)}")
    except Exception as e:
        logger.error(f"Checkout error: {e}")
        raise HTTPException(status_code=500, detail=f"Checkout failed: {str(e)}")

    # Create payment_transactions record
    await db.payment_transactions.insert_one({
        "session_id": session.id,
        "user_id": user["_id"],
        "email": user["email"],
        "package_id": req.package_id,
        "tier": package["tier"],
        "billing": package["billing"],
        "amount": package["amount"],
        "currency": package["currency"],
        "payment_status": "initiated",
        "status": "pending",
        "metadata": metadata,
        "created_at": datetime.now(timezone.utc)
    })

    return {"url": session.url, "session_id": session.id}

@api_router.get("/subscriptions/status/{session_id}")
async def get_subscription_status(
    session_id: str,
    request: Request,
    user: dict = Depends(get_current_user)
):
    """Poll Stripe checkout status and update subscription"""
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Payment service not configured")

    stripe_sdk.api_key = api_key
    stripe_session = stripe_sdk.checkout.Session.retrieve(session_id)

    # Update payment transaction
    txn = await db.payment_transactions.find_one({"session_id": session_id})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {
            "payment_status": stripe_session.payment_status,
            "status": stripe_session.status,
            "amount_total": stripe_session.amount_total,
            "updated_at": datetime.now(timezone.utc)
        }}
    )

    # If paid and not already activated, activate the subscription
    if stripe_session.payment_status == "paid":
        already_activated = txn.get("subscription_activated", False)
        if not already_activated:
            billing = txn.get("billing", "monthly")
            tier = txn.get("tier", "individual")
            if billing == "annual":
                expires_at = datetime.now(timezone.utc) + timedelta(days=365)
            else:
                expires_at = datetime.now(timezone.utc) + timedelta(days=30)

            await db.users.update_one(
                {"_id": ObjectId(user["_id"])},
                {"$set": {
                    "subscription": {
                        "tier": tier,
                        "billing": billing,
                        "status": "active",
                        "package_id": txn.get("package_id"),
                        "activated_at": datetime.now(timezone.utc).isoformat(),
                        "expires_at": expires_at.isoformat(),
                        "session_id": session_id
                    }
                }}
            )

            await db.payment_transactions.update_one(
                {"session_id": session_id},
                {"$set": {"subscription_activated": True}}
            )

    return {
        "status": stripe_session.status,
        "payment_status": stripe_session.payment_status,
        "amount_total": stripe_session.amount_total,
        "currency": stripe_session.currency
    }

@api_router.get("/subscriptions/current")
async def get_current_subscription(user: dict = Depends(get_current_user)):
    """Get the current user's subscription details"""
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    sub = user_doc.get("subscription", {})
    tier = get_user_subscription_tier(user_doc)
    is_trial = sub.get("status") == "trial" and tier != "free"
    trial_days = get_trial_days_remaining(user_doc) if is_trial else 0

    return {
        "tier": tier,
        "billing": sub.get("billing"),
        "status": sub.get("status", "none"),
        "is_trial": is_trial,
        "trial_days_remaining": trial_days,
        "expires_at": sub.get("expires_at"),
        "activated_at": sub.get("activated_at"),
        "features": TIER_FEATURES.get(tier, TIER_FEATURES["free"])
    }

@api_router.get("/subscriptions/packages")
async def get_subscription_packages():
    """Get available subscription packages (public)"""
    return {
        pkg_id: {
            "id": pkg_id,
            "name": pkg["name"],
            "tier": pkg["tier"],
            "billing": pkg["billing"],
            "amount": pkg["amount"],
            "currency": pkg["currency"],
            "display_price": pkg["display_price"]
        }
        for pkg_id, pkg in SUBSCRIPTION_PACKAGES.items()
    }

@app.post("/api/webhook/stripe")
async def stripe_webhook(request: Request):
    """Handle Stripe webhook events"""
    try:
        body = await request.body()
        api_key = os.environ.get("STRIPE_API_KEY")
        stripe_sdk.api_key = api_key


        event = json.loads(body.decode('utf-8'))

        event_type = event.get('type', '')
        session_data = event.get('data', {}).get('object', {})
        session_id = session_data.get('id')
        payment_status = session_data.get('payment_status')

        if event_type == 'checkout.session.completed' and session_id and payment_status == 'paid':
            # Check for EWI Code purchase
            ewi_txn = await db.ewi_code_purchases.find_one({"session_id": session_id})
            if ewi_txn and ewi_txn.get("status") != "active":
                await db.ewi_code_purchases.update_one(
                    {"session_id": session_id},
                    {"$set": {"status": "active", "payment_status": "paid", "activated_at": datetime.now(timezone.utc)}}
                )

            # Check for subscription purchase
            txn = await db.payment_transactions.find_one({"session_id": session_id})
            if txn and not txn.get("subscription_activated", False):
                billing = txn.get("billing", "monthly")
                tier = txn.get("tier", "individual")
                if billing == "annual":
                    expires_at = datetime.now(timezone.utc) + timedelta(days=365)
                else:
                    expires_at = datetime.now(timezone.utc) + timedelta(days=30)

                await db.users.update_one(
                    {"_id": ObjectId(txn["user_id"])},
                    {"$set": {
                        "subscription": {
                            "tier": tier,
                            "billing": billing,
                            "status": "active",
                            "package_id": txn.get("package_id"),
                            "activated_at": datetime.now(timezone.utc).isoformat(),
                            "expires_at": expires_at.isoformat(),
                            "session_id": session_id
                        }
                    }}
                )

                await db.payment_transactions.update_one(
                    {"session_id": session_id},
                    {"$set": {
                        "subscription_activated": True,
                        "payment_status": "paid",
                        "status": "complete",
                        "updated_at": datetime.now(timezone.utc)
                    }}
                )

        return {"status": "ok"}
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        return {"status": "error", "message": str(e)}

# ============== PDF Generation ==============

from fpdf import FPDF

class LuxuryPDF(FPDF):
    def __init__(self):
        super().__init__()
        self.set_auto_page_break(auto=True, margin=15)
    
    def header(self):
        self.set_fill_color(20, 20, 20)
        self.rect(0, 0, 210, 297, 'F')
        self.set_text_color(245, 245, 245)
        self.set_font('Helvetica', 'B', 12)
        self.cell(0, 10, 'EXECUTIVE WARDROBE INTELLIGENCE', align='C', new_x='LMARGIN', new_y='NEXT')
        self.ln(5)
    
    def footer(self):
        self.set_y(-15)
        self.set_font('Helvetica', '', 8)
        self.set_text_color(163, 163, 163)
        self.cell(0, 10, f'Page {self.page_no()}', align='C')

@api_router.get("/wardrobe/guides/{guide_id}/pdf")
async def download_guide_pdf(guide_id: str, user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")
    guide = await db.wardrobe_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")
    
    pdf = LuxuryPDF()
    pdf.add_page()
    
    content = guide["guide_content"]
    
    # Title
    pdf.set_font('Helvetica', 'B', 24)
    pdf.set_text_color(245, 245, 245)
    title = content.get("title", "Executive Wardrobe Guide")
    pdf.cell(0, 20, title, align='C', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(10)
    
    # Core Wardrobe
    if "core_wardrobe" in content:
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(229, 229, 229)
        pdf.cell(0, 10, 'CORE WARDROBE', new_x='LMARGIN', new_y='NEXT')
        pdf.ln(2)
        
        pdf.set_font('Helvetica', '', 10)
        pdf.set_text_color(163, 163, 163)
        for category, items in content["core_wardrobe"].items():
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(200, 200, 200)
            pdf.cell(0, 8, category.replace('_', ' ').upper(), new_x='LMARGIN', new_y='NEXT')
            pdf.set_font('Helvetica', '', 9)
            pdf.set_text_color(163, 163, 163)
            if isinstance(items, list):
                for item in items[:5]:
                    if item:
                        pdf.cell(0, 6, f'  - {str(item)[:80]}', new_x='LMARGIN', new_y='NEXT')
        pdf.ln(5)
    
    # Color Palette
    if "color_palette" in content:
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(229, 229, 229)
        pdf.cell(0, 10, 'COLOR PALETTE', new_x='LMARGIN', new_y='NEXT')
        pdf.set_font('Helvetica', '', 9)
        pdf.set_text_color(163, 163, 163)
        for cat, colors in content["color_palette"].items():
            if isinstance(colors, list):
                pdf.cell(0, 6, f'{cat.upper()}: {", ".join(str(c) for c in colors[:5])}', new_x='LMARGIN', new_y='NEXT')
        pdf.ln(5)
    
    # Do/Don't Rules
    if "do_rules" in content or "dont_rules" in content:
        pdf.set_font('Helvetica', 'B', 14)
        pdf.set_text_color(229, 229, 229)
        pdf.cell(0, 10, 'STYLE RULES', new_x='LMARGIN', new_y='NEXT')
        pdf.set_font('Helvetica', '', 9)
        pdf.set_text_color(163, 163, 163)
        do_rules = content.get("do_rules", [])
        if isinstance(do_rules, list):
            for rule in do_rules[:5]:
                if rule:
                    pdf.cell(0, 6, f'DO: {str(rule)[:70]}', new_x='LMARGIN', new_y='NEXT')
        dont_rules = content.get("dont_rules", [])
        if isinstance(dont_rules, list):
            for rule in dont_rules[:5]:
                if rule:
                    pdf.cell(0, 6, f"DON'T: {str(rule)[:70]}", new_x='LMARGIN', new_y='NEXT')
    
    # Output
    pdf_output = pdf.output()
    
    return Response(
        content=bytes(pdf_output),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=wardrobe_guide_{guide_id}.pdf"}
    )

# ============== Health & Root ==============

@api_router.get("/")
async def root():
    return {"message": "Executive Wardrobe Intelligence API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router
app.include_router(api_router)

# Include EWI Code router
from ewi_code import router as ewi_code_router, init as ewi_code_init
ewi_code_init(db, get_current_user, put_object, get_object)
app.include_router(ewi_code_router)

# CORS - Build allowed origins from env (supports preview, production, and custom domains)
_cors_origins_raw = os.environ.get("CORS_ORIGINS", "")
_frontend_url = os.environ.get("FRONTEND_URL", "")
_cors_origins = set()
for origin in _cors_origins_raw.split(","):
    origin = origin.strip()
    if origin and origin != "*":
        _cors_origins.add(origin)
if _frontend_url:
    _cors_origins.add(_frontend_url.rstrip("/"))

from starlette.middleware.cors import CORSMiddleware as _BaseCORS
from starlette.types import ASGIApp, Receive, Scope, Send

class DynamicCORSMiddleware:
    """CORS middleware that dynamically allows known origins + same-host origins."""
    def __init__(self, app: ASGIApp):
        self.app = app
        self.allowed_origins = _cors_origins

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return

        headers = dict(scope.get("headers", []))
        origin = headers.get(b"origin", b"").decode()

        # Allow if origin matches any configured origin, or if it's same-host
        is_allowed = not self.allowed_origins or origin in self.allowed_origins or not origin

        if scope["type"] == "http":
            if scope.get("method") == "OPTIONS":
                response_headers = [
                    (b"access-control-allow-methods", b"GET, POST, PUT, DELETE, OPTIONS, PATCH"),
                    (b"access-control-allow-headers", b"*"),
                    (b"access-control-max-age", b"600"),
                ]
                if is_allowed and origin:
                    response_headers.append((b"access-control-allow-origin", origin.encode()))
                    response_headers.append((b"access-control-allow-credentials", b"true"))

                async def send_preflight(message):
                    pass

                await send({"type": "http.response.start", "status": 200, "headers": response_headers})
                await send({"type": "http.response.body", "body": b""})
                return

            async def send_with_cors(message):
                if message["type"] == "http.response.start" and is_allowed and origin:
                    headers = list(message.get("headers", []))
                    headers.append((b"access-control-allow-origin", origin.encode()))
                    headers.append((b"access-control-allow-credentials", b"true"))
                    message["headers"] = headers
                await send(message)

            await self.app(scope, receive, send_with_cors)
        else:
            await self.app(scope, receive, send)

app.add_middleware(DynamicCORSMiddleware)

# Startup event
@app.on_event("startup")
async def startup():
    # Initialize object storage
    try:
        init_storage()
    except Exception as e:
        logger.warning(f"Storage init skipped: {e}")
    
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.wardrobe_guides.create_index("user_id")
    await db.outfits.create_index("user_id")
    await db.closet_items.create_index("user_id")
    await db.closet_items.create_index([("user_id", 1), ("item_type", 1)])
    await db.payment_transactions.create_index("session_id", unique=True)
    await db.payment_transactions.create_index("user_id")
    await db.ewi_code_purchases.create_index("user_id")
    await db.ewi_code_purchases.create_index("session_id", unique=True)
    await db.ewi_code_guides.create_index("user_id")
    await db.ewi_code_company_profiles.create_index("user_id", unique=True)
    
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@executivewardrobe.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin123!")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "name": "Administrator",
            "role": "admin",
            "preferences": {"temp_unit": "C", "default_formality": 7, "default_dress_code": "Business Professional"},
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Admin user created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info(f"Admin password updated: {admin_email}")
    
    # Write test credentials
    Path("/app/memory").mkdir(exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write("# Test Credentials\n\n")
        f.write("## Admin Account\n")
        f.write(f"- Email: {admin_email}\n")
        f.write(f"- Password: {admin_password}\n")
        f.write("- Role: admin\n\n")
        f.write("## Auth Endpoints\n")
        f.write("- POST /api/auth/register\n")
        f.write("- POST /api/auth/login\n")
        f.write("- POST /api/auth/logout\n")
        f.write("- GET /api/auth/me\n")
        f.write("- POST /api/auth/refresh\n")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
