# Executive Wardrobe Intelligence (EWI) - Product Requirements Document

## Problem Statement
Build a luxury-grade application that generates custom corporate wardrobe systems and outfit recommendations for high-income professionals. Features include Wardrobe Guide Generator, Outfit Engine, Digital Closet, Subscription Tiers, and The EWI Code™ enterprise product with visual mockup generation.

## Architecture
- **Frontend**: React + Tailwind CSS + Shadcn UI (port 3000)
- **Backend**: FastAPI + MongoDB (port 8001)
- **Auth**: JWT token-based (localStorage + Authorization: Bearer)
- **API Routing**: Relative `/api/...` paths via Axios instance (`src/utils/api.js`)
- **Payments**: Stripe (LIVE key) — subscriptions + one-time EWI Code purchases
- **AI**: OpenAI GPT-5.2 (text) + GPT Image 1 (visual mockups) via Emergent LLM Key
- **Storage**: Emergent Object Storage (closet images, company logos)
- **PDF**: fpdf2 (wardrobe guides + EWI Code documents with embedded visuals)

## Completed Features
- [x] JWT Authentication (token-based, localStorage)
- [x] AI-Powered Wardrobe Guide Generator with PDF Export
- [x] Outfit Generator Engine + Quick Outfit Widget
- [x] Digital Closet with Object Storage
- [x] Subscription Tiers (Individual/Corporate) via Stripe LIVE
- [x] 7-Day Free Trial + Promo code EWIVIP
- [x] Custom landing page with executive imagery
- [x] **The EWI Code™** — Enterprise B2B product
  - Premium landing page with 2-tier pricing + Enterprise Protocol Licensing
  - Stripe one-time payment checkout
  - 7-step builder wizard
  - GPT-5.2 powered corporate appearance doctrine generation
  - Premium PDF export with company branding
  - Guide management dashboard
  - Contact form + email link
- [x] **Visual Mockup Generation** (Apr 22, 2026)
  - "Include visual mockups" toggle in builder
  - GPT Image 1 generates 3 premium dark-mode editorial images per guide
  - Images based on actual wardrobe selections
  - Inline display in Full Document preview
  - Dedicated Visual Mockups tab with all images
  - Regenerate visuals without changing guide text
  - Images embedded in PDF export
  - Fallback placeholder blocks when generation fails

## Key Files
- `/app/backend/server.py` — Main FastAPI server
- `/app/backend/ewi_code.py` — EWI Code router module
- `/app/backend/ewi_visual_service.py` — Visual mockup generation service
- `/app/frontend/src/pages/EwiCodeLandingPage.js` — Landing + pricing + contact
- `/app/frontend/src/pages/EwiCodeBuilderPage.js` — 7-step builder
- `/app/frontend/src/pages/EwiCodePreviewPage.js` — Preview + visuals + export
- `/app/frontend/src/pages/EwiCodeDashboardPage.js` — Guide management

## Backlog
- P2: Export Digital Closet inventory to PDF
- P2: Save outfit "looks" / history to user profile
- P3: Visual example pages (do/don't) for EWI Code
- P3: DOCX export for EWI Code
- P3: Employee acknowledgment forms
- P3: CRM for client management
- P3: White-label guides / Annual update workflows
