"""
EWI Code™ — Visual Mockup Generation Service
Generates premium dark-mode editorial wardrobe mockup images
"""

import os
import uuid
import base64
import logging
from typing import Optional, List
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration

logger = logging.getLogger(__name__)

STYLE_PREFIX = """Ultra-premium men's executive wardrobe editorial photograph, shot from above on a dark matte charcoal surface. Dark mode aesthetic, luxury menswear campaign style. Soft directional studio lighting with subtle shadows. Clean composition with generous negative space. Colors: black, charcoal, deep navy, soft grey, stone, chrome, matte textures. No bright backgrounds. No casual or streetwear. No flashy fashion. No female styling. No gold-heavy styling. Photorealistic, 4K detail, magazine-quality."""


def _build_items_from_appearance(appearance: dict) -> List[str]:
    """Extract selected wardrobe items from appearance standards"""
    items = []
    mapping = {
        "suits": "tailored suit",
        "jackets": "structured blazer",
        "ties": "silk tie",
        "dress_shirts": "crisp dress shirt",
        "polos": "knit polo",
        "knitwear": "fine-gauge merino knitwear",
        "chinos": "tailored chinos",
        "loafers_boots": "polished leather dress shoes",
    }
    for key, desc in mapping.items():
        val = appearance.get(key, "not_required")
        if val in ("required", "optional"):
            items.append(desc)

    colors = appearance.get("colors_patterns", "")
    return items, colors


def _build_items_from_guide_content(guide_content: dict) -> List[str]:
    """Extract concrete wardrobe items from generated guide content"""
    items = []
    approved = guide_content.get("approved_attire", {})
    for category, data in approved.items():
        if isinstance(data, dict) and data.get("details"):
            for detail in data["details"][:2]:
                items.append(str(detail))
        elif isinstance(data, dict) and data.get("standard"):
            items.append(str(data["standard"])[:80])
    return items[:8]


def build_visual_prompts(input_data: dict, guide_content: dict) -> List[dict]:
    """Build image generation prompts from user selections and guide content"""
    appearance = input_data.get("appearance_standards", {})
    selected_items, color_notes = _build_items_from_appearance(appearance)
    content_items = _build_items_from_guide_content(guide_content)

    color_direction = f"Color palette: {color_notes}." if color_notes else "Color palette: navy, charcoal, white, stone."

    prompts = []

    # Prompt 1: Executive Wardrobe Preview — full composition
    items_desc = ", ".join(selected_items[:6]) if selected_items else "navy suit, white dress shirt, charcoal trousers, leather oxford shoes"
    prompts.append({
        "label": "Executive Wardrobe Preview",
        "prompt": f"{STYLE_PREFIX} A complete men's executive wardrobe laid flat in an elegant arrangement. Items include: {items_desc}. {color_direction} Items arranged with precise spacing on dark surface, each piece clearly visible. Premium flat-lay editorial composition."
    })

    # Prompt 2: Selected Pieces — detail close-up
    detail_items = content_items[:4] if content_items else selected_items[:4]
    detail_desc = ", ".join(detail_items) if detail_items else "navy wool suit jacket, white poplin shirt, burgundy silk tie, black cap-toe oxford"
    prompts.append({
        "label": "Selected Pieces",
        "prompt": f"{STYLE_PREFIX} Close-up detail shot of premium men's wardrobe pieces arranged on dark charcoal leather surface. Focus on texture and craftsmanship. Items: {detail_desc}. {color_direction} Macro-style detail, visible fabric texture and stitching quality. Luxury product photography."
    })

    # Prompt 3: Visual Style Reference — styled vignette
    formality = input_data.get("workforce_context", {}).get("formality_level", "business_professional")
    if formality in ("business_formal", "business_professional"):
        scene = "A refined menswear vignette: tailored suit draped over a dark leather chair, dress shirt folded beside polished shoes, silk tie coiled precisely, luxury watch and leather belt arranged nearby."
    else:
        scene = "A refined smart-casual menswear vignette: structured blazer draped over a dark surface, knit polo folded neatly, tailored chinos, suede loafers, and minimal leather accessories arranged with precision."
    prompts.append({
        "label": "Visual Style Reference",
        "prompt": f"{STYLE_PREFIX} {scene} {color_direction} Dark moody atmosphere, editorial still life composition."
    })

    return prompts


async def generate_visual_mockups(input_data: dict, guide_content: dict, max_images: int = 3) -> List[dict]:
    """Generate premium dark-mode mockup images for the guide"""
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        logger.warning("EMERGENT_LLM_KEY not set — visual generation skipped")
        return []

    prompts = build_visual_prompts(input_data, guide_content)[:max_images]
    results = []

    image_gen = OpenAIImageGeneration(api_key=api_key)

    for prompt_data in prompts:
        try:
            images = await image_gen.generate_images(
                prompt=prompt_data["prompt"],
                model="gpt-image-1",
                number_of_images=1,
            )
            if images and len(images) > 0:
                image_b64 = base64.b64encode(images[0]).decode("utf-8")
                results.append({
                    "label": prompt_data["label"],
                    "image_base64": image_b64,
                    "prompt_used": prompt_data["prompt"][:200],
                    "status": "generated",
                })
                logger.info(f"Visual generated: {prompt_data['label']}")
            else:
                results.append({
                    "label": prompt_data["label"],
                    "image_base64": None,
                    "status": "empty_response",
                })
        except Exception as e:
            logger.error(f"Visual generation failed for '{prompt_data['label']}': {e}")
            results.append({
                "label": prompt_data["label"],
                "image_base64": None,
                "status": f"error: {str(e)[:100]}",
            })

    return results
