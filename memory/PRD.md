# EWI Source — Product Requirements Document

## Original Problem Statement
Enhance the EWI (Executive Wardrobe Intelligence) web app with a new premium module called **EWI Source** — a high-end sourcing intelligence system that translates EWI recommendations into precise retailer guidance. User explicitly requested a trimmed/MVP version under 100 credits.

## User Choices (confirmed)
- Full 5-factor scoring model (Price 25 / Fit 25 / Style 20 / Category 15 / Quality 15)
- All 10 retailers seeded
- Saved Sourcing included
- Pricing UI: defaults (static marketing page, no enforcement)
- "View via EWI Source" button attached to all guide items

## Architecture
- **Backend**: FastAPI + Motor (MongoDB async). Single `server.py` with seed-on-startup hook for 10 retailers + 6 guide items. All routes under `/api` prefix.
- **Frontend**: React 19 + React Router 7 + Tailwind + shadcn/ui. Dark-mode-only via forced `.dark` class. Fraunces serif display + Manrope body. Anonymous user_id in localStorage for saved-sourcing and bookmarks.
- **Scoring**: deterministic 5-factor composition, sub-score ranges validated, rationale synthesised from score signals.

## Core Requirements (static)
- Dark-mode-only EWI aesthetic (black/charcoal/soft white with #c8a96a accent)
- Non-salesy institutional tone — "sourcing intelligence, not retail transactions"
- Future extensibility hooks (View Items button stub) for affiliate/API integration
- 5-factor scoring transparency on every recommendation
- data-testid coverage on every interactive element

## Implemented (2026-02)
- 10-retailer database (SuitSupply, Spier & Mackay, Todd Snyder, J.Crew, Banana Republic, COS, Uniqlo, Ralph Lauren, Brooks Brothers, Zara) with price_tier, price_min/max, fit_profile, style_profile, category_strengths, quality_score, description
- 6 guide items (navy suit, unstructured blazer, charcoal trousers, white oxford, camel overcoat, black derby)
- 5-factor scoring engine with rationale synthesis and result ranking
- Endpoints: `/api/retailers`, `/api/guides`, `/api/source/search`, `/api/source/guide/{id}`, `/api/saved-sources` (CRUD), `/api/bookmarks` (CRUD, idempotent)
- Pages: Home, Source (full search form + results), Guides, Guide Detail (with "View via EWI Source" modal), Saved, Pricing (4-tier ladder)
- SourcingDialog with per-retailer score breakdown, confidence ring, bookmark toggle, save-to-library
- Backend test suite: 17/17 passing (`/app/backend/tests/test_ewi_source.py`)

## Prioritised Backlog (Next Phase)
### P0 (next enablement)
- Real auth + user accounts (currently anonymous/localStorage)
- Premium tier enforcement (paywall gating top-5 vs top-2, unlimited search)
- Stripe / Razorpay checkout for Source + Pro tiers

### P1
- Affiliate link / retailer API integration (wire up "View items" button)
- Personalised fit refinement (Pro tier) — learns from save/bookmark patterns
- Body-type optimisation scoring factor (Pro tier)
- Admin CRUD for retailers & guide items

### P2
- Price tracking & inventory signals
- Shareable sourcing links
- Export PDF "sourcing brief" for executives
- Analytics dashboard on retailer performance

## Next Tasks
1. Add auth & per-user accounts (Emergent Google Auth or JWT)
2. Implement Stripe subscription flow for Source $19 / Pro $39
3. Wire tier-gating middleware on `/api/source/search` (limit results by tier)
4. Build affiliate integration framework for "View items"
