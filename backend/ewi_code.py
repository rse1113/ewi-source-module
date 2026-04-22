"""
The EWI Code™ — Corporate Appearance Doctrine Engine
Standalone B2B enterprise product endpoints
"""

import os
import json
import uuid
import logging
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, HTTPException, Request, Response, Depends, File, UploadFile
from pydantic import BaseModel, Field
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient

import stripe as stripe_sdk
from emergentintegrations.llm.chat import LlmChat, UserMessage
from ewi_visual_service import generate_visual_mockups, build_visual_prompts

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ewi-code")

# Will be set by server.py on startup
db = None
get_current_user = None
put_object_fn = None
get_object_fn = None
APP_NAME = "ewi-wardrobe"

def init(database, auth_dependency, put_obj_fn, get_obj_fn):
    global db, get_current_user, put_object_fn, get_object_fn
    db = database
    get_current_user = auth_dependency
    put_object_fn = put_obj_fn
    get_object_fn = get_obj_fn


# ============== Tier Configuration ==============

EWI_CODE_TIERS = {
    "core": {
        "name": "The EWI Code\u2122",
        "price": 6500,
        "display_price": "$6,500",
        "max_revisions": 2,
        "features": [
            "Full custom company-branded appearance guide",
            "Role-based variations (basic)",
            "Premium PDF output",
            "Quick reference summary page",
            "Onboarding insert",
            "Up to 2 revisions",
            "Save and regenerate functionality",
        ],
        "role_depth": "basic",
        "export_formats": ["pdf"],
        "max_departments": 0,
    },
    "executive": {
        "name": "The EWI Code\u2122 \u2014 Executive Edition",
        "price": 9500,
        "display_price": "$9,500",
        "max_revisions": 3,
        "features": [
            "Everything in Core, plus:",
            "Expanded role-based standards (leadership vs staff)",
            "Executive-specific appearance addendum",
            "Manager enforcement guide",
            "Enhanced customization inputs",
            "Multiple export formats (PDF + structured text)",
            "Priority generation speed",
            "Up to 3 revisions",
        ],
        "role_depth": "expanded",
        "export_formats": ["pdf", "text"],
        "max_departments": 3,
    },
    "institutional": {
        "name": "The EWI Code\u2122 \u2014 Institutional Edition",
        "price": 14500,
        "display_price": "$14,500",
        "max_revisions": 5,
        "features": [
            "Everything in Executive Edition, plus:",
            "Multi-department or multi-location standards",
            "Advanced customization across roles and environments",
            "White-glove level document structuring",
            "Multiple output variations",
            "Expanded onboarding materials",
            "Maximum customization flexibility",
            "Up to 5 revisions",
        ],
        "role_depth": "full",
        "export_formats": ["pdf", "text"],
        "max_departments": 10,
    },
}


# ============== Pydantic Models ==============

class EwiCodeCheckoutRequest(BaseModel):
    tier: str
    origin_url: str

class ContactInquiryRequest(BaseModel):
    full_name: str
    company: Optional[str] = None
    email: str
    message: str

class CompanyProfileInput(BaseModel):
    company_name: str
    brand_colors: List[str] = Field(default_factory=lambda: ["#0a0a0a", "#C5A880"])
    tagline: Optional[str] = None
    leadership_intro: Optional[str] = None

class WorkforceContextInput(BaseModel):
    industry: str
    workplace_type: str
    client_facing: bool = True
    geography: str
    climate: str
    formality_level: str
    leadership_expectations: str
    employee_expectations: str
    departments: List[str] = Field(default_factory=list)

class AppearanceStandardsInput(BaseModel):
    suits: str = "required"
    jackets: str = "required"
    ties: str = "optional"
    dress_shirts: str = "required"
    polos: str = "not_required"
    knitwear: str = "optional"
    chinos: str = "optional"
    denim: str = "not_required"
    sneakers: str = "not_required"
    loafers_boots: str = "required"
    logos: str = "not_required"
    colors_patterns: str = ""
    casual_friday: bool = False
    seasonal_flexibility: bool = True
    travel_standards: str = ""

class GroomingInput(BaseModel):
    facial_hair: str = "neatly_trimmed"
    hair_standards: str = "professional"
    tattoos: str = "covered"
    piercings: str = "minimal"
    fragrance: str = "subtle"
    fit_expectations: str = "tailored"
    garment_condition: str = "impeccable"
    shoe_condition: str = "polished"
    accessories: str = "classic_minimal"

class RoleVariationsInput(BaseModel):
    executives: Optional[str] = None
    sales: Optional[str] = None
    client_facing: Optional[str] = None
    operations: Optional[str] = None
    hospitality: Optional[str] = None
    field_staff: Optional[str] = None

class OutputBrandingInput(BaseModel):
    document_title: Optional[str] = None
    include_cover_page: bool = True
    include_quick_reference: bool = True
    include_enforcement_guide: bool = False
    include_onboarding_insert: bool = True
    include_visual_mockups: bool = True

class EwiCodeGenerateRequest(BaseModel):
    company_profile: CompanyProfileInput
    workforce_context: WorkforceContextInput
    appearance_standards: AppearanceStandardsInput
    grooming: GroomingInput
    role_variations: RoleVariationsInput
    output_branding: OutputBrandingInput


# ============== Helper: Get User Access ==============

async def get_user_ewi_access(user_id: str) -> Optional[dict]:
    purchase = await db.ewi_code_purchases.find_one(
        {"user_id": user_id, "status": "active"},
        sort=[("created_at", -1)]
    )
    if not purchase:
        return None
    tier_key = purchase.get("tier", "core")
    tier_config = EWI_CODE_TIERS.get(tier_key, EWI_CODE_TIERS["core"])
    return {
        "tier": tier_key,
        "tier_name": tier_config["name"],
        "max_revisions": tier_config["max_revisions"],
        "role_depth": tier_config["role_depth"],
        "export_formats": tier_config["export_formats"],
        "max_departments": tier_config["max_departments"],
        "purchase_id": str(purchase["_id"]),
        "purchased_at": purchase["created_at"].isoformat() if isinstance(purchase["created_at"], datetime) else purchase["created_at"],
    }


# ============== Public Endpoints ==============

@router.get("/tiers")
async def get_tiers():
    return {
        key: {
            "name": t["name"],
            "price": t["price"],
            "display_price": t["display_price"],
            "features": t["features"],
            "max_revisions": t["max_revisions"],
            "role_depth": t["role_depth"],
            "export_formats": t["export_formats"],
        }
        for key, t in EWI_CODE_TIERS.items()
    }


@router.post("/contact")
async def submit_contact_inquiry(req: ContactInquiryRequest):
    """Store contact inquiry from the EWI Code landing page"""
    await db.ewi_code_inquiries.insert_one({
        "full_name": req.full_name,
        "company": req.company,
        "email": req.email,
        "message": req.message,
        "status": "new",
        "created_at": datetime.now(timezone.utc),
    })
    return {"message": "Inquiry received"}


# ============== Purchase Endpoints ==============

@router.post("/checkout")
async def create_ewi_code_checkout(req: EwiCodeCheckoutRequest, request: Request):
    user = await get_current_user(request)
    tier = EWI_CODE_TIERS.get(req.tier)
    if not tier:
        raise HTTPException(status_code=400, detail="Invalid tier")

    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Payment service not configured")

    stripe_sdk.api_key = api_key
    origin = req.origin_url.rstrip("/")
    success_url = f"{origin}/ewi-code/success?session_id={{CHECKOUT_SESSION_ID}}&tier={req.tier}"
    cancel_url = f"{origin}/ewi-code"

    amount_in_cents = tier["price"] * 100

    metadata = {
        "user_id": user["_id"],
        "user_email": user["email"],
        "product": "ewi_code",
        "tier": req.tier,
    }

    try:
        session = stripe_sdk.checkout.Session.create(
            line_items=[{
                "price_data": {
                    "currency": "usd",
                    "product_data": {"name": tier["name"]},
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
    except Exception as e:
        logger.error(f"EWI Code checkout error: {e}")
        raise HTTPException(status_code=502, detail=f"Payment service error: {str(e)}")

    await db.ewi_code_purchases.insert_one({
        "session_id": session.id,
        "user_id": user["_id"],
        "email": user["email"],
        "tier": req.tier,
        "amount": tier["price"],
        "currency": "usd",
        "status": "pending",
        "payment_status": "initiated",
        "created_at": datetime.now(timezone.utc),
    })

    return {"url": session.url, "session_id": session.id}


@router.get("/purchase/status/{session_id}")
async def get_purchase_status(session_id: str, request: Request):
    user = await get_current_user(request)
    api_key = os.environ.get("STRIPE_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Payment service not configured")

    stripe_sdk.api_key = api_key
    stripe_session = stripe_sdk.checkout.Session.retrieve(session_id)

    txn = await db.ewi_code_purchases.find_one({"session_id": session_id})
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")

    if stripe_session.payment_status == "paid" and txn.get("status") != "active":
        await db.ewi_code_purchases.update_one(
            {"session_id": session_id},
            {"$set": {
                "status": "active",
                "payment_status": "paid",
                "activated_at": datetime.now(timezone.utc),
            }}
        )

    return {
        "status": stripe_session.status,
        "payment_status": stripe_session.payment_status,
        "tier": txn.get("tier"),
    }


@router.get("/access")
async def get_ewi_code_access(request: Request):
    user = await get_current_user(request)
    access = await get_user_ewi_access(user["_id"])
    if not access:
        return {"has_access": False}
    return {"has_access": True, **access}


# ============== Company Profile ==============

@router.post("/company-profile")
async def save_company_profile(profile: CompanyProfileInput, request: Request):
    user = await get_current_user(request)
    access = await get_user_ewi_access(user["_id"])
    if not access:
        raise HTTPException(status_code=403, detail="EWI Code purchase required")

    existing = await db.ewi_code_company_profiles.find_one({"user_id": user["_id"]})
    profile_data = profile.model_dump()
    profile_data["user_id"] = user["_id"]
    profile_data["updated_at"] = datetime.now(timezone.utc)

    if existing:
        await db.ewi_code_company_profiles.update_one(
            {"user_id": user["_id"]},
            {"$set": profile_data}
        )
    else:
        profile_data["created_at"] = datetime.now(timezone.utc)
        await db.ewi_code_company_profiles.insert_one(profile_data)

    return {"message": "Company profile saved"}


@router.get("/company-profile")
async def get_company_profile(request: Request):
    user = await get_current_user(request)
    profile = await db.ewi_code_company_profiles.find_one(
        {"user_id": user["_id"]}, {"_id": 0, "user_id": 0}
    )
    return profile or {}


@router.post("/company-profile/logo")
async def upload_company_logo(request: Request, file: UploadFile = File(...)):
    user = await get_current_user(request)
    access = await get_user_ewi_access(user["_id"])
    if not access:
        raise HTTPException(status_code=403, detail="EWI Code purchase required")

    ext = file.filename.split(".")[-1].lower() if "." in file.filename else ""
    allowed = {"jpg", "jpeg", "png", "webp"}
    if ext not in allowed:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: jpg, jpeg, png, webp")

    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max 5MB")

    mime_map = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
    path = f"{APP_NAME}/ewi-code/logos/{user['_id']}/{uuid.uuid4()}.{ext}"

    result = put_object_fn(path, data, mime_map[ext])

    await db.ewi_code_company_profiles.update_one(
        {"user_id": user["_id"]},
        {"$set": {"logo_path": result["path"], "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )

    return {"logo_path": result["path"]}


@router.get("/company-profile/logo")
async def get_company_logo(request: Request):
    user = await get_current_user(request)
    profile = await db.ewi_code_company_profiles.find_one({"user_id": user["_id"]})
    if not profile or not profile.get("logo_path"):
        raise HTTPException(status_code=404, detail="Logo not found")

    data, content_type = get_object_fn(profile["logo_path"])
    return Response(content=data, media_type=content_type)


# ============== Guide Generation ==============

async def generate_ewi_code_document(input_data: dict, tier: str) -> dict:
    """Generate The EWI Code document using GPT-5.2"""
    api_key = os.environ.get("EMERGENT_LLM_KEY")

    cp = input_data.get("company_profile", {})
    wc = input_data.get("workforce_context", {})
    ap = input_data.get("appearance_standards", {})
    gr = input_data.get("grooming", {})
    rv = input_data.get("role_variations", {})
    ob = input_data.get("output_branding", {})

    tier_config = EWI_CODE_TIERS.get(tier, EWI_CODE_TIERS["core"])

    role_instruction = ""
    if tier_config["role_depth"] == "basic":
        role_instruction = "Include basic role distinctions between leadership and general staff."
    elif tier_config["role_depth"] == "expanded":
        role_instruction = "Include expanded role-based standards with separate sections for executives, managers, and staff. Include a manager enforcement guide."
    else:
        role_instruction = "Include comprehensive multi-department role-based standards with separate sections for executives, managers, client-facing, operations, hospitality, and field staff. Include detailed enforcement guidelines and expanded onboarding materials."

    system_message = """You are the world's foremost corporate image strategist. You create institutional-grade appearance doctrine documents for Fortune 500 companies, global law firms, and elite financial institutions.

Your output must read like a premium consulting deliverable — concise, authoritative, and institutional in tone. Never casual, never generic. Every sentence must convey executive authority.

Respond ONLY with valid JSON. No markdown, no code blocks, no extra text."""

    prompt = f"""Create "The EWI Code" — a company-issued appearance doctrine for {cp.get('company_name', 'the organization')}.

COMPANY CONTEXT:
- Company: {cp.get('company_name', 'N/A')}
- Tagline: {cp.get('tagline', 'N/A')}
- Industry: {wc.get('industry', 'N/A')}
- Workplace: {wc.get('workplace_type', 'N/A')}
- Client-Facing: {wc.get('client_facing', True)}
- Geography/Climate: {wc.get('geography', 'N/A')} / {wc.get('climate', 'N/A')}
- Formality: {wc.get('formality_level', 'N/A')}
- Leadership Expectations: {wc.get('leadership_expectations', 'N/A')}
- Employee Expectations: {wc.get('employee_expectations', 'N/A')}
- Departments: {', '.join(wc.get('departments', [])) or 'General'}

APPEARANCE STANDARDS:
- Suits: {ap.get('suits', 'required')}
- Jackets: {ap.get('jackets', 'required')}
- Ties: {ap.get('ties', 'optional')}
- Dress Shirts: {ap.get('dress_shirts', 'required')}
- Polos: {ap.get('polos', 'not_required')}
- Knitwear: {ap.get('knitwear', 'optional')}
- Chinos: {ap.get('chinos', 'optional')}
- Denim: {ap.get('denim', 'not_required')}
- Sneakers: {ap.get('sneakers', 'not_required')}
- Loafers/Boots: {ap.get('loafers_boots', 'required')}
- Company Logos: {ap.get('logos', 'not_required')}
- Colors/Patterns: {ap.get('colors_patterns', 'conservative')}
- Casual Friday: {ap.get('casual_friday', False)}
- Seasonal Flexibility: {ap.get('seasonal_flexibility', True)}
- Travel Standards: {ap.get('travel_standards', 'maintain standards')}

GROOMING:
- Facial Hair: {gr.get('facial_hair', 'neatly_trimmed')}
- Hair: {gr.get('hair_standards', 'professional')}
- Tattoos: {gr.get('tattoos', 'covered')}
- Piercings: {gr.get('piercings', 'minimal')}
- Fragrance: {gr.get('fragrance', 'subtle')}
- Fit: {gr.get('fit_expectations', 'tailored')}
- Garment Condition: {gr.get('garment_condition', 'impeccable')}
- Shoe Condition: {gr.get('shoe_condition', 'polished')}
- Accessories: {gr.get('accessories', 'classic_minimal')}

ROLE VARIATIONS:
- Executives: {rv.get('executives', 'highest standard')}
- Sales: {rv.get('sales', 'client-appropriate')}
- Client-Facing: {rv.get('client_facing', 'business professional')}
- Operations: {rv.get('operations', 'business casual')}
- Hospitality: {rv.get('hospitality', 'uniform standard')}
- Field Staff: {rv.get('field_staff', 'branded casual')}

TIER INSTRUCTION: {role_instruction}

Document Title: {ob.get('document_title') or f'The EWI Code — {cp.get("company_name", "Company")}'}

Return a JSON object with this EXACT structure:
{{
    "title": "The EWI Code",
    "subtitle": "Corporate Appearance Doctrine for [Company Name]",
    "introduction": {{
        "purpose": "2-3 sentences on the purpose of this appearance standard",
        "philosophy": "2-3 sentences on the company's appearance philosophy"
    }},
    "approved_attire": {{
        "suits": {{"standard": "description", "details": ["detail1", "detail2"]}},
        "shirts": {{"standard": "description", "details": ["detail1", "detail2"]}},
        "trousers": {{"standard": "description", "details": ["detail1", "detail2"]}},
        "footwear": {{"standard": "description", "details": ["detail1", "detail2"]}},
        "outerwear": {{"standard": "description", "details": ["detail1", "detail2"]}},
        "accessories": {{"standard": "description", "details": ["detail1", "detail2"]}}
    }},
    "prohibited_attire": ["item1", "item2", "item3", "item4", "item5", "item6", "item7", "item8"],
    "grooming_standards": {{
        "hair": "standard",
        "facial_hair": "standard",
        "fragrance": "standard",
        "tattoos": "standard",
        "piercings": "standard",
        "nails": "standard"
    }},
    "fit_and_tailoring": ["standard1", "standard2", "standard3", "standard4"],
    "footwear_guidance": {{"approved": ["item1", "item2"], "prohibited": ["item1", "item2"]}},
    "accessories_guidance": {{"approved": ["item1", "item2"], "prohibited": ["item1", "item2"]}},
    "color_guidance": {{
        "approved_colors": ["color1", "color2", "color3"],
        "accent_colors": ["color1", "color2"],
        "prohibited_patterns": ["pattern1", "pattern2"]
    }},
    "role_variations": {{
        "executives": {{"summary": "text", "specifics": ["detail1", "detail2"]}},
        "managers": {{"summary": "text", "specifics": ["detail1", "detail2"]}},
        "client_facing": {{"summary": "text", "specifics": ["detail1", "detail2"]}},
        "general_staff": {{"summary": "text", "specifics": ["detail1", "detail2"]}}
    }},
    "seasonal_guidance": {{
        "summer": ["item1", "item2"],
        "winter": ["item1", "item2"],
        "transitional": ["item1", "item2"]
    }},
    "travel_and_events": {{
        "business_travel": ["guideline1", "guideline2"],
        "client_events": ["guideline1", "guideline2"],
        "company_events": ["guideline1", "guideline2"]
    }},
    "quick_reference": {{
        "always": ["item1", "item2", "item3", "item4"],
        "never": ["item1", "item2", "item3", "item4"]
    }},
    "enforcement_guidance": {{
        "manager_responsibilities": ["resp1", "resp2"],
        "escalation_process": "brief description",
        "grace_period": "brief description"
    }},
    "closing_statement": "A brief, authoritative closing statement about upholding the company's image standard."
}}"""

    chat = LlmChat(
        api_key=api_key,
        session_id=f"ewi-code-{uuid.uuid4()}",
        system_message=system_message,
    ).with_model("openai", "gpt-5.2")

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
        logger.error(f"Failed to parse EWI Code response: {response[:500]}")
        return {"error": "Failed to generate document", "raw_response": response[:500]}


# ============== Guide CRUD ==============

@router.post("/guides/generate")
async def create_ewi_code_guide(req: EwiCodeGenerateRequest, request: Request):
    user = await get_current_user(request)
    access = await get_user_ewi_access(user["_id"])
    if not access:
        raise HTTPException(status_code=403, detail="EWI Code purchase required")

    tier = access["tier"]
    input_data = req.model_dump()

    guide_content = await generate_ewi_code_document(input_data, tier)

    # Generate visual mockups if requested
    visual_assets = []
    include_visuals = req.output_branding.include_visual_mockups
    if include_visuals:
        try:
            visual_assets = await generate_visual_mockups(input_data, guide_content, max_images=3)
        except Exception as e:
            logger.error(f"Visual generation failed: {e}")

    guide_doc = {
        "user_id": user["_id"],
        "purchase_id": access["purchase_id"],
        "tier": tier,
        "input_data": input_data,
        "guide_content": guide_content,
        "company_name": req.company_profile.company_name,
        "revision_number": 1,
        "max_revisions": access["max_revisions"],
        "status": "generated",
        "visual_assets": visual_assets,
        "visual_generation_status": "generated" if visual_assets else ("skipped" if not include_visuals else "failed"),
        "visuals_last_generated_at": datetime.now(timezone.utc) if visual_assets else None,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    }
    result = await db.ewi_code_guides.insert_one(guide_doc)

    return {
        "id": str(result.inserted_id),
        "company_name": req.company_profile.company_name,
        "tier": tier,
        "guide_content": guide_content,
        "revision_number": 1,
        "visual_assets": [{"label": v["label"], "status": v["status"], "has_image": bool(v.get("image_base64"))} for v in visual_assets],
        "visual_generation_status": guide_doc["visual_generation_status"],
        "created_at": guide_doc["created_at"].isoformat(),
    }


@router.get("/guides")
async def list_ewi_code_guides(request: Request):
    user = await get_current_user(request)
    guides = await db.ewi_code_guides.find(
        {"user_id": user["_id"]},
        {"guide_content": 0}
    ).sort("created_at", -1).to_list(100)

    return [{
        "id": str(g["_id"]),
        "company_name": g.get("company_name", ""),
        "tier": g.get("tier", "core"),
        "revision_number": g.get("revision_number", 1),
        "max_revisions": g.get("max_revisions", 2),
        "status": g.get("status", "generated"),
        "visual_generation_status": g.get("visual_generation_status", "none"),
        "has_visuals": bool(g.get("visual_assets")),
        "created_at": g["created_at"].isoformat() if isinstance(g["created_at"], datetime) else g["created_at"],
        "updated_at": g["updated_at"].isoformat() if isinstance(g["updated_at"], datetime) else g.get("updated_at", ""),
    } for g in guides]


@router.get("/guides/{guide_id}")
async def get_ewi_code_guide(guide_id: str, request: Request):
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    return {
        "id": str(guide["_id"]),
        "company_name": guide.get("company_name", ""),
        "tier": guide.get("tier", "core"),
        "input_data": guide.get("input_data", {}),
        "guide_content": guide.get("guide_content", {}),
        "revision_number": guide.get("revision_number", 1),
        "max_revisions": guide.get("max_revisions", 2),
        "status": guide.get("status", "generated"),
        "visual_assets": [{"label": v.get("label",""), "has_image": bool(v.get("image_base64")), "status": v.get("status","")} for v in guide.get("visual_assets", [])],
        "visual_generation_status": guide.get("visual_generation_status", "none"),
        "created_at": guide["created_at"].isoformat() if isinstance(guide["created_at"], datetime) else guide["created_at"],
    }


@router.post("/guides/{guide_id}/regenerate")
async def regenerate_ewi_code_guide(guide_id: str, req: EwiCodeGenerateRequest, request: Request):
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    current_rev = guide.get("revision_number", 1)
    max_rev = guide.get("max_revisions", 2)
    if current_rev >= max_rev:
        raise HTTPException(status_code=400, detail=f"Maximum revisions ({max_rev}) reached for this guide")

    tier = guide.get("tier", "core")
    input_data = req.model_dump()
    guide_content = await generate_ewi_code_document(input_data, tier)

    await db.ewi_code_guides.update_one(
        {"_id": oid},
        {"$set": {
            "input_data": input_data,
            "guide_content": guide_content,
            "company_name": req.company_profile.company_name,
            "revision_number": current_rev + 1,
            "updated_at": datetime.now(timezone.utc),
        }}
    )

    return {
        "id": guide_id,
        "company_name": req.company_profile.company_name,
        "tier": tier,
        "guide_content": guide_content,
        "revision_number": current_rev + 1,
        "max_revisions": max_rev,
    }


@router.delete("/guides/{guide_id}")
async def delete_ewi_code_guide(guide_id: str, request: Request):
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    result = await db.ewi_code_guides.delete_one({"_id": oid, "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Guide not found")

    return {"message": "Guide deleted"}


@router.post("/guides/{guide_id}/duplicate")
async def duplicate_ewi_code_guide(guide_id: str, request: Request):
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    access = await get_user_ewi_access(user["_id"])
    if not access:
        raise HTTPException(status_code=403, detail="EWI Code purchase required")

    new_doc = {
        "user_id": user["_id"],
        "purchase_id": access["purchase_id"],
        "tier": guide.get("tier", "core"),
        "input_data": guide.get("input_data", {}),
        "guide_content": guide.get("guide_content", {}),
        "company_name": guide.get("company_name", "") + " (Copy)",
        "revision_number": 1,
        "max_revisions": access["max_revisions"],
        "status": "generated",
        "visual_assets": guide.get("visual_assets", []),
        "visual_generation_status": guide.get("visual_generation_status", "none"),
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    }
    result = await db.ewi_code_guides.insert_one(new_doc)

    return {
        "id": str(result.inserted_id),
        "company_name": new_doc["company_name"],
        "message": "Guide duplicated",
    }


# ============== Visual Mockup Endpoints ==============

@router.post("/guides/{guide_id}/generate-visuals")
async def generate_guide_visuals(guide_id: str, request: Request):
    """Generate or regenerate visual mockups for a guide"""
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    input_data = guide.get("input_data", {})
    guide_content = guide.get("guide_content", {})

    visual_assets = await generate_visual_mockups(input_data, guide_content, max_images=3)

    await db.ewi_code_guides.update_one(
        {"_id": oid},
        {"$set": {
            "visual_assets": visual_assets,
            "visual_generation_status": "generated" if any(v.get("image_base64") for v in visual_assets) else "failed",
            "visuals_last_generated_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
        }}
    )

    return {
        "visual_assets": [{"label": v["label"], "has_image": bool(v.get("image_base64")), "status": v["status"]} for v in visual_assets],
        "visual_generation_status": "generated" if any(v.get("image_base64") for v in visual_assets) else "failed",
    }


@router.get("/guides/{guide_id}/visuals/{index}")
async def get_guide_visual(guide_id: str, index: int, request: Request):
    """Serve a visual mockup image by index"""
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    assets = guide.get("visual_assets", [])
    if index < 0 or index >= len(assets):
        raise HTTPException(status_code=404, detail="Visual not found")

    b64 = assets[index].get("image_base64")
    if not b64:
        raise HTTPException(status_code=404, detail="Image not available")

    import base64 as b64_mod
    image_bytes = b64_mod.b64decode(b64)
    return Response(content=image_bytes, media_type="image/png")


# ============== PDF Generation ==============

from fpdf import FPDF

class EwiCodePDF(FPDF):
    def __init__(self, company_name="", brand_colors=None):
        super().__init__()
        self.set_auto_page_break(auto=True, margin=20)
        self.company_name = company_name
        self.brand_color = self._hex_to_rgb(brand_colors[0] if brand_colors else "#0a0a0a")
        self.accent_color = self._hex_to_rgb(brand_colors[1] if brand_colors and len(brand_colors) > 1 else "#C5A880")

    def _hex_to_rgb(self, hex_color):
        hex_color = hex_color.lstrip('#')
        return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))

    def header(self):
        self.set_fill_color(15, 15, 15)
        self.rect(0, 0, 210, 297, 'F')

    def footer(self):
        self.set_y(-15)
        self.set_font('Helvetica', '', 7)
        self.set_text_color(120, 120, 120)
        self.cell(0, 10, f'{self.company_name}  |  The EWI Code  |  Page {self.page_no()}', align='C')


def _add_section_heading(pdf, title):
    pdf.set_font('Helvetica', 'B', 16)
    pdf.set_text_color(197, 168, 128)
    pdf.cell(0, 12, title.upper(), new_x='LMARGIN', new_y='NEXT')
    pdf.set_draw_color(197, 168, 128)
    pdf.line(pdf.get_x(), pdf.get_y(), pdf.get_x() + 50, pdf.get_y())
    pdf.ln(6)


def _sanitize_text(text):
    """Replace Unicode characters not supported by Helvetica"""
    replacements = {
        '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"',
        '\u2013': '-', '\u2014': '--', '\u2026': '...', '\u2022': '-',
        '\u00a0': ' ', '\u2032': "'", '\u2033': '"', '\u00ad': '-',
    }
    result = str(text)
    for old, new in replacements.items():
        result = result.replace(old, new)
    # Remove any remaining non-latin1 characters
    return result.encode('latin-1', errors='replace').decode('latin-1')


def _add_body_text(pdf, text, bold=False):
    style = 'B' if bold else ''
    pdf.set_font('Helvetica', style, 9)
    pdf.set_text_color(200, 200, 200)
    pdf.multi_cell(0, 5, _sanitize_text(str(text)[:500]))
    pdf.ln(2)


def _add_bullet_list(pdf, items):
    pdf.set_font('Helvetica', '', 9)
    pdf.set_text_color(180, 180, 180)
    for item in items[:15]:
        if item:
            pdf.cell(0, 5, _sanitize_text(f'    \u2022  {str(item)[:90]}'), new_x='LMARGIN', new_y='NEXT')
    pdf.ln(3)


def _build_cover_page(pdf, content, company_name):
    pdf.add_page()
    pdf.ln(60)
    pdf.set_font('Helvetica', 'B', 32)
    pdf.set_text_color(197, 168, 128)
    pdf.cell(0, 15, 'THE EWI CODE', align='C', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(5)
    pdf.set_font('Helvetica', '', 10)
    pdf.set_text_color(160, 160, 160)
    pdf.cell(0, 8, 'CORPORATE APPEARANCE DOCTRINE', align='C', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(15)
    pdf.set_draw_color(197, 168, 128)
    pdf.line(70, pdf.get_y(), 140, pdf.get_y())
    pdf.ln(15)
    pdf.set_font('Helvetica', 'B', 18)
    pdf.set_text_color(230, 230, 230)
    pdf.cell(0, 10, company_name.upper(), align='C', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(5)
    subtitle = content.get("subtitle", "")
    if subtitle:
        pdf.set_font('Helvetica', '', 10)
        pdf.set_text_color(140, 140, 140)
        pdf.cell(0, 8, subtitle, align='C', new_x='LMARGIN', new_y='NEXT')


def _build_content_pages(pdf, content):
    # Introduction
    intro = content.get("introduction", {})
    if intro:
        pdf.add_page()
        _add_section_heading(pdf, "Introduction")
        if intro.get("purpose"):
            _add_body_text(pdf, intro["purpose"])
        if intro.get("philosophy"):
            pdf.ln(3)
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(197, 168, 128)
            pdf.cell(0, 7, 'APPEARANCE PHILOSOPHY', new_x='LMARGIN', new_y='NEXT')
            _add_body_text(pdf, intro["philosophy"])

    # Approved Attire
    approved = content.get("approved_attire", {})
    if approved:
        pdf.add_page()
        _add_section_heading(pdf, "Approved Attire")
        for category, data in approved.items():
            pdf.set_font('Helvetica', 'B', 11)
            pdf.set_text_color(220, 220, 220)
            pdf.cell(0, 8, category.replace('_', ' ').upper(), new_x='LMARGIN', new_y='NEXT')
            if isinstance(data, dict):
                if data.get("standard"):
                    _add_body_text(pdf, data["standard"])
                if data.get("details"):
                    _add_bullet_list(pdf, data["details"])
            pdf.ln(2)

    # Prohibited Attire
    prohibited = content.get("prohibited_attire", [])
    if prohibited:
        _add_section_heading(pdf, "Prohibited Attire")
        _add_bullet_list(pdf, prohibited)

    # Grooming Standards
    grooming = content.get("grooming_standards", {})
    if grooming:
        pdf.add_page()
        _add_section_heading(pdf, "Grooming & Presentation Standards")
        for key, val in grooming.items():
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(210, 210, 210)
            pdf.cell(0, 7, key.replace('_', ' ').upper(), new_x='LMARGIN', new_y='NEXT')
            _add_body_text(pdf, val)

    # Fit and Tailoring
    fit = content.get("fit_and_tailoring", [])
    if fit:
        _add_section_heading(pdf, "Fit & Tailoring Standards")
        _add_bullet_list(pdf, fit)

    # Color Guidance
    colors = content.get("color_guidance", {})
    if colors:
        pdf.add_page()
        _add_section_heading(pdf, "Color & Pattern Guidance")
        if colors.get("approved_colors"):
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(210, 210, 210)
            pdf.cell(0, 7, 'APPROVED COLORS', new_x='LMARGIN', new_y='NEXT')
            _add_bullet_list(pdf, colors["approved_colors"])
        if colors.get("accent_colors"):
            pdf.set_font('Helvetica', 'B', 10)
            pdf.cell(0, 7, 'ACCENT COLORS', new_x='LMARGIN', new_y='NEXT')
            _add_bullet_list(pdf, colors["accent_colors"])
        if colors.get("prohibited_patterns"):
            pdf.set_font('Helvetica', 'B', 10)
            pdf.cell(0, 7, 'PROHIBITED PATTERNS', new_x='LMARGIN', new_y='NEXT')
            _add_bullet_list(pdf, colors["prohibited_patterns"])

    # Role Variations
    roles = content.get("role_variations", {})
    if roles:
        pdf.add_page()
        _add_section_heading(pdf, "Role-Based Standards")
        for role, data in roles.items():
            pdf.set_font('Helvetica', 'B', 11)
            pdf.set_text_color(220, 220, 220)
            pdf.cell(0, 8, role.replace('_', ' ').upper(), new_x='LMARGIN', new_y='NEXT')
            if isinstance(data, dict):
                if data.get("summary"):
                    _add_body_text(pdf, data["summary"])
                if data.get("specifics"):
                    _add_bullet_list(pdf, data["specifics"])
            pdf.ln(2)

    # Seasonal Guidance
    seasonal = content.get("seasonal_guidance", {})
    if seasonal:
        pdf.add_page()
        _add_section_heading(pdf, "Seasonal Guidance")
        for season, items in seasonal.items():
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(210, 210, 210)
            pdf.cell(0, 7, season.upper(), new_x='LMARGIN', new_y='NEXT')
            if isinstance(items, list):
                _add_bullet_list(pdf, items)

    # Travel & Events
    travel = content.get("travel_and_events", {})
    if travel:
        _add_section_heading(pdf, "Travel & Event Standards")
        for context, items in travel.items():
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(210, 210, 210)
            pdf.cell(0, 7, context.replace('_', ' ').upper(), new_x='LMARGIN', new_y='NEXT')
            if isinstance(items, list):
                _add_bullet_list(pdf, items)

    # Quick Reference
    qr = content.get("quick_reference", {})
    if qr:
        pdf.add_page()
        _add_section_heading(pdf, "Quick Reference")
        if qr.get("always"):
            pdf.set_font('Helvetica', 'B', 11)
            pdf.set_text_color(100, 180, 100)
            pdf.cell(0, 8, 'ALWAYS', new_x='LMARGIN', new_y='NEXT')
            _add_bullet_list(pdf, qr["always"])
        if qr.get("never"):
            pdf.set_font('Helvetica', 'B', 11)
            pdf.set_text_color(200, 100, 100)
            pdf.cell(0, 8, 'NEVER', new_x='LMARGIN', new_y='NEXT')
            _add_bullet_list(pdf, qr["never"])

    # Enforcement Guidance
    enforcement = content.get("enforcement_guidance", {})
    if enforcement:
        pdf.add_page()
        _add_section_heading(pdf, "Manager Enforcement Guide")
        if enforcement.get("manager_responsibilities"):
            _add_bullet_list(pdf, enforcement["manager_responsibilities"])
        if enforcement.get("escalation_process"):
            pdf.set_font('Helvetica', 'B', 10)
            pdf.set_text_color(210, 210, 210)
            pdf.cell(0, 7, 'ESCALATION PROCESS', new_x='LMARGIN', new_y='NEXT')
            _add_body_text(pdf, enforcement["escalation_process"])
        if enforcement.get("grace_period"):
            pdf.set_font('Helvetica', 'B', 10)
            pdf.cell(0, 7, 'GRACE PERIOD', new_x='LMARGIN', new_y='NEXT')
            _add_body_text(pdf, enforcement["grace_period"])

    # Closing
    closing = content.get("closing_statement", "")
    if closing:
        pdf.add_page()
        pdf.ln(40)
        pdf.set_draw_color(197, 168, 128)
        pdf.line(70, pdf.get_y(), 140, pdf.get_y())
        pdf.ln(15)
        pdf.set_font('Helvetica', 'I', 11)
        pdf.set_text_color(180, 180, 180)
        pdf.multi_cell(0, 7, _sanitize_text(str(closing)), align='C')


def _build_visual_pages(pdf, visual_assets):
    """Add visual mockup pages to the PDF"""
    import base64 as b64_mod
    import tempfile
    import os

    valid_visuals = [v for v in visual_assets if v.get("image_base64")]
    if not valid_visuals:
        return

    pdf.add_page()
    _add_section_heading(pdf, "Executive Wardrobe Preview")
    pdf.set_font('Helvetica', '', 9)
    pdf.set_text_color(160, 160, 160)
    pdf.cell(0, 6, 'Visual style references based on selected appearance standards.', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(8)

    for visual in valid_visuals:
        try:
            img_bytes = b64_mod.b64decode(visual["image_base64"])
            tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
            tmp.write(img_bytes)
            tmp.close()

            # Check remaining space on page
            if pdf.get_y() > 140:
                pdf.add_page()

            pdf.set_font('Helvetica', 'B', 9)
            pdf.set_text_color(197, 168, 128)
            label = _sanitize_text(visual.get("label", "Visual Reference"))
            pdf.cell(0, 7, label.upper(), new_x='LMARGIN', new_y='NEXT')
            pdf.ln(3)

            # Place image centered, max width 170mm
            x_pos = (210 - 170) / 2
            pdf.image(tmp.name, x=x_pos, w=170)
            pdf.ln(10)

            os.unlink(tmp.name)
        except Exception as e:
            logger.error(f"Failed to embed visual in PDF: {e}")


@router.get("/guides/{guide_id}/pdf")
async def download_ewi_code_pdf(guide_id: str, request: Request):
    user = await get_current_user(request)
    try:
        oid = ObjectId(guide_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Guide not found")

    guide = await db.ewi_code_guides.find_one({"_id": oid, "user_id": user["_id"]})
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    content = guide.get("guide_content", {})
    company_name = guide.get("company_name", "Company")

    profile = await db.ewi_code_company_profiles.find_one({"user_id": user["_id"]})
    brand_colors = profile.get("brand_colors", ["#0f0f0f", "#C5A880"]) if profile else ["#0f0f0f", "#C5A880"]

    pdf = EwiCodePDF(company_name=company_name, brand_colors=brand_colors)

    _build_cover_page(pdf, content, company_name)
    _build_content_pages(pdf, content)

    # Add visual mockup pages if they exist
    visual_assets = guide.get("visual_assets", [])
    if visual_assets:
        _build_visual_pages(pdf, visual_assets)

    pdf_output = pdf.output()

    filename = f"The_EWI_Code_{company_name.replace(' ', '_')}.pdf"
    return Response(
        content=bytes(pdf_output),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
