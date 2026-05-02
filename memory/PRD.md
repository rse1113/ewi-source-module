# EWI Source — Product Requirements Document

## Original Problem Statement
Enhance the EWI (Executive Wardrobe Intelligence) web app with a new premium module called **EWI Source** — a high-end sourcing intelligence system that translates EWI recommendations into precise retailer guidance.

## Phases
- **Phase 1 (2026-02, trimmed MVP)** — core sourcing module, 5-factor scoring, 10 retailers, 6 guides, saved sourcing + bookmarks (anonymous).
- **Phase 2 (2026-02)** — Emergent Google Auth, anonymous-data migration, Stripe checkout for $19 Source / $39 Pro, tier-gated search.
- **Phase 3 (2026-02)** — subscription management (cancel / reactivate), persistent DB-level expiry sweep, inline one-click checkout from locked retailer cards, Authorization-Bearer auth (cross-origin compatible).

## Architecture
- **Backend**: FastAPI + Motor. Single `server.py` (~980 lines, next phase: split into routers). `httpx` for Emergent OAuth. `emergentintegrations.payments.stripe.checkout` for Stripe (test mode via `STRIPE_API_KEY=sk_test_emergent`).
- **Frontend**: React 19, React Router 7, Tailwind, shadcn/ui. Dark-mode-only, Fraunces serif + Manrope body, gold accent `#c8a96a`. Authorization-Bearer auth via localStorage `ewi_session_token` (works across origins; cookie path still set for same-origin deployments). AuthProvider + synchronous session_id detection in AppRouter.
- **Tier model**: `subscription_tier` ∈ {free, source, pro} + `current_period_end` + `cancel_at_period_end`. Expired paid tiers are **persistently** downgraded in MongoDB on next read (not just masked).

## Implemented (cumulative, 2026-02)
### Phase 1
- 10 retailers, 6 guides, 5-factor scoring engine
- Endpoints: retailers, guides, /source/search, /source/guide/{id}, /saved-sources (CRUD), /bookmarks (CRUD)
- Pages: Home, Source, Guides, GuideDetail (with "View via EWI Source"), Saved, Pricing
### Phase 2
- /auth/session, /auth/me, /auth/logout (with anonymous-data migration on first login)
- /payments/checkout, /payments/status/{id} (graceful "unknown" fallback), /webhook/stripe
- Tier-gated `/source/search` & `/source/guide/{id}` — free: top 2 full + ranks 3–5 locked (rationale=null, score=null, total_score preserved)
- Auth-aware saved-sources + bookmarks (fall back to `user_id` param when anonymous)
- Pages: Login, AuthCallback, PaymentSuccess
- Navbar user menu with tier badge

### Phase 3
- `_apply_expiry_sweep()` — expired paid tiers auto-downgraded in DB on read, with `subscription_expired_at` timestamp
- `/api/subscription` (GET) — returns tier, period_end, cancel_at_period_end, expired_at
- `/api/subscription/cancel` (POST) — idempotent flip of `cancel_at_period_end=true`; access preserved until period end
- `/api/subscription/reactivate` (POST) — restores auto-renew
- Account page (`/account`) with profile card + subscription card (tier, period end, inline upgrade or cancel/reactivate + confirmation dialog)
- Navbar user menu now shows **Account & billing** link
- `useCheckout()` hook — shared Stripe checkout trigger used from both RetailerCard and AccountPage
- **Locked retailer cards** now have direct inline **Unlock · $19** + **Pro · $39** buttons (one-click checkout, no /pricing redirect)
- /auth/session returns `session_token` in body for Authorization-Bearer storage; cookie still set for same-origin fallback
- Frontend axios switched from `withCredentials:true` + cookies to `Authorization: Bearer` from localStorage — works across origins (critical for preview deployments where frontend and backend have different hostnames)

## Test Coverage
- Phase 1: 17/17
- Phase 2: 19/21 → 7/7 retest after fixes
- Phase 3: 28/28
- **Total: 54/54 green across all phases**

## Remaining Backlog
### P1
- Split `server.py` (~980 lines) into `auth_router`, `subscription_router`, `payments_router`, `source_router`
- Real Stripe recurring subscriptions via stripe_price_id (currently: 30-day one-off access, renewed by re-purchase)
- Stripe customer portal (card update, invoice history) — complements our in-app cancel/reactivate
- Email receipts on checkout success (Resend or SendGrid)
- Background cron to reconcile subscription state with Stripe (handles webhook losses)
- Affiliate / retailer API integration behind "View items" CTA

### P2
- Body-type optimisation scoring factor (Pro-tier exclusive)
- Admin CRUD for retailers & guide items
- Personalised fit refinement learned from save/bookmark patterns
- Price tracking & inventory signals per retailer
- Shareable sourcing-brief PDF export
- Multi-user Enterprise accounts with sourcing-standards library

## Migration Brief
See `/app/MIGRATION_BRIEF.md` for the file-by-file spec the user can hand to the agent in their original EWI workspace to merge this module into `execwardrobeintel.com`.
