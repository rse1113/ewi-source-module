# Executive Wardrobe Intelligence (EWI) - Product Requirements Document

## Problem Statement
Build a luxury-grade application that generates custom corporate wardrobe systems and outfit recommendations for high-income professionals. Primary features include a Custom Corporate Outfit Guide Generator, an Outfit Generator Engine, a Digital Closet, Subscription Tiers, and The EWI Code™ enterprise product.

## Architecture
- **Frontend**: React + Tailwind CSS + Shadcn UI (port 3000)
- **Backend**: FastAPI + MongoDB (port 8001)
- **Auth**: JWT token-based (localStorage + Authorization: Bearer)
- **API Routing**: Relative `/api/...` paths via Axios instance (`src/utils/api.js`)
- **Payments**: Stripe (LIVE key) — subscriptions + one-time EWI Code purchases
- **AI**: OpenAI GPT-5.2 (text) via Emergent LLM Key
- **Storage**: Emergent Object Storage (closet images, company logos)
- **PDF**: fpdf2 (wardrobe guides + EWI Code documents)

## Completed Features
- [x] JWT Authentication (token-based, localStorage)
- [x] AI-Powered Wardrobe Guide Generator with PDF Export
- [x] Outfit Generator Engine + Quick Outfit Widget
- [x] Digital Closet with Object Storage
- [x] Subscription Tiers (Individual/Corporate) via Stripe LIVE
- [x] 7-Day Free Trial for new users
- [x] Promo code support (EWIVIP)
- [x] Custom landing page with executive imagery
- [x] Download PDF functionality (verified Apr 14, 2026)
- [x] **The EWI Code™** — Enterprise B2B product (Apr 15, 2026)
  - Premium landing page with 3-tier pricing ($6,500 / $9,500 / $14,500)
  - Stripe one-time payment checkout
  - 7-step builder wizard (Company Identity → Workforce Context → Appearance Standards → Grooming → Roles → Output → Generate)
  - GPT-5.2 powered corporate appearance doctrine generation
  - Premium PDF export with company branding
  - Guide management dashboard (save, duplicate, delete)
  - Tier-based feature gating (basic/expanded/full role depth)
  - Revision tracking (2/3/5 based on tier)
  - Company profile & logo upload

## The EWI Code™ — Technical Details
### Frontend Pages
- `/ewi-code` — Premium landing page with pricing
- `/ewi-code/success` — Post-purchase verification
- `/ewi-code/builder` — 7-step configuration wizard
- `/ewi-code/preview/:id` — Document preview with tabs (Full/Quick Ref/Enforcement)
- `/ewi-code/dashboard` — Saved guides management

### Backend Module
- `/app/backend/ewi_code.py` — Separate router module with all EWI Code logic
- Collections: `ewi_code_purchases`, `ewi_code_guides`, `ewi_code_company_profiles`

### API Endpoints
- GET `/api/ewi-code/tiers` — Public tier info
- POST `/api/ewi-code/checkout` — Stripe checkout
- GET `/api/ewi-code/purchase/status/{session_id}` — Payment verification
- GET `/api/ewi-code/access` — User access check
- POST/GET `/api/ewi-code/company-profile` — Company profile CRUD
- POST `/api/ewi-code/company-profile/logo` — Logo upload
- POST `/api/ewi-code/guides/generate` — AI generation
- GET `/api/ewi-code/guides` — List guides
- GET `/api/ewi-code/guides/{id}` — Get guide
- POST `/api/ewi-code/guides/{id}/regenerate` — Regenerate with revision tracking
- POST `/api/ewi-code/guides/{id}/duplicate` — Duplicate guide
- DELETE `/api/ewi-code/guides/{id}` — Delete guide
- GET `/api/ewi-code/guides/{id}/pdf` — PDF export

## Backlog (Prioritized)
- P2: Export Digital Closet inventory to PDF
- P2: Save outfit "looks" / history to user profile
- P3: Visual example pages (do/don't) for EWI Code
- P3: DOCX export for EWI Code
- P3: Employee acknowledgment forms
- P3: CRM for client management
- P3: White-label guides for firms
- P3: API for HR onboarding systems
- P3: Google Analytics Integration

## DB Schema
- `users`: {email, hashed_password, name, role, subscription, preferences, created_at}
- `payment_transactions`: {session_id, user_id, amount, status, tier, billing}
- `wardrobe_guides`: {user_id, input_data, guide_content, created_at}
- `ewi_code_purchases`: {session_id, user_id, tier, amount, status, payment_status, created_at}
- `ewi_code_guides`: {user_id, purchase_id, tier, input_data, guide_content, company_name, revision_number, max_revisions, status}
- `ewi_code_company_profiles`: {user_id, company_name, brand_colors, tagline, leadership_intro, logo_path}
