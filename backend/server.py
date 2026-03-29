from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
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
import base64

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

ROOT_DIR = Path(__file__).parent

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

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

# ============== Auth Endpoints ==============

@api_router.post("/auth/register")
async def register(input: UserRegister, response: Response):
    email = input.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(input.password)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "name": input.name,
        "role": "user",
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": email, "name": input.name, "role": "user"}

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
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": user["email"], "name": user["name"], "role": user["role"]}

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
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(refresh, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        access_token = create_access_token(str(user["_id"]), user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
        return {"message": "Token refreshed"}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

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

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event
@app.on_event("startup")
async def startup():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.wardrobe_guides.create_index("user_id")
    await db.outfits.create_index("user_id")
    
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
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Admin user created: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})
        logger.info(f"Admin password updated: {admin_email}")
    
    # Write test credentials
    Path("/app/memory").mkdir(exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n")
        f.write(f"## Admin Account\n")
        f.write(f"- Email: {admin_email}\n")
        f.write(f"- Password: {admin_password}\n")
        f.write(f"- Role: admin\n\n")
        f.write(f"## Auth Endpoints\n")
        f.write(f"- POST /api/auth/register\n")
        f.write(f"- POST /api/auth/login\n")
        f.write(f"- POST /api/auth/logout\n")
        f.write(f"- GET /api/auth/me\n")
        f.write(f"- POST /api/auth/refresh\n")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
