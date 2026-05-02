# EWI Source — Product Requirements Document

## Original Problem Statement
Enhance the EWI (Executive Wardrobe Intelligence) web app with a new premium module called **EWI Source** — a high-end sourcing intelligence system that translates EWI recommendations into precise retailer guidance.

## Phases
- **Phase 1 (2026-02, trimmed MVP)**: Core sourcing module, 5-factor scoring, 10 retailers, 6 guides, saved sourcing + bookmarks (anonymous).
- **Phase 2 (2026-02)**: Emergent Google Auth, anonymous-data migration on first login, Stripe checkout for $19 Source / $39 Pro tiers, tier-gated search (free: top 2 full + 3–5 locked w/ unlock CTA).

## Architecture
- **Backend**: FastAPI + Motor (MongoDB async). Single `server.py`. httpx for Emergent OAuth session exchange. `emergentintegrations.payments.stripe.checkout` for Stripe (test mode via `STRIPE_API_KEY=sk_test_emergent`).
- **Frontend**: React 19, React Router 7, Tailwind, shadcn/ui. Dark-mode-only (`.dark` class), Fraunces serif + Manrope body, gold accent `#c8a96a`. AuthProvider context, synchronous session_id detection in AppRouter to prevent race conditions.
- **Session model**: httpOnly `session_token` cookie (7-day) + `Authorization: Bearer <token>` fallback. Anonymous users still work via `user_id` localStorage UUID.
- **Tier model**: `subscription_tier` ∈ {free, source, pro} + `current_period_end`. Expired paid tiers auto-downgrade to free via `_user_tier()` check. 30-day period on checkout success.

## Implemented (2026-02, cumulative)
### Phase 1
- 10-retailer DB, 6 guide items, 5-factor scoring engine with rationale synthesis
- Endpoints: /retailers, /guides, /source/search, /source/guide/{id}, /saved-sources (CRUD), /bookmarks (CRUD)
- Pages: Home, Source (full search form + results), Guides, Guide Detail (with "View via EWI Source" modal), Saved, Pricing
- Anonymous user_id in localStorage

### Phase 2
- **Auth**: /auth/session (exchange Emergent session_id + migrate anonymous data), /auth/me, /auth/logout
- **Stripe**: /payments/checkout (auth'd, creates Stripe Checkout session + pending payment_transactions row), /payments/status/{id} (polling, idempotent upgrade application, graceful fallback when Stripe proxy can't resolve), /webhook/stripe (event-driven subscription activation)
- **Tier gating**: `/source/search` & `/source/guide/{id}` now return `{ tier, unlocked_count, results }`; free tier gets 2 unlocked + 3 locked (`locked:true`, `score:null`, `rationale:null`, `total_score` still present for display)
- **Auth-aware CRUD**: saved-sources + bookmarks infer user from session when authenticated, fall back to `user_id` param when anonymous
- **Migration**: On first login, saved-sources and bookmarks under anonymous `user_id` are transferred to the authenticated account (with dedupe on retailer_id collisions)
- **Pages**: Login, AuthCallback (synchronous fragment handling), PaymentSuccess (polling with timeout + retry)
- **Navbar**: user avatar + tier badge + sign out dropdown
- **Locked retailer card variant**: blurred rationale, diagonal shimmer overlay, prominent "Unlock" CTA → /pricing
- **Free-tier banners** on SourcePage + SourcingDialog with inline upgrade links
- **Test infrastructure**: `/app/auth_testing.md` + `/app/memory/test_credentials.md` with MongoDB session seeding scripts

## Test Coverage
- Phase 1: 17/17 passing
- Phase 2: 19/21 originally → both criticals fixed (CORS + payments/status graceful fallback) → retest 7/7
- Total backend regression pipeline: 26/26 green

## Prioritised Backlog
### P0 (next)
- Stripe webhook signature verification hardening + idempotency guard on double-apply
- Background sweeper to actually downgrade expired paid tiers in DB (currently only in read-path)
- Split `server.py` into auth/payments/source routers (file is ~890 lines)

### P1
- Affiliate / retailer API integration for "View items" CTA
- Personalised fit refinement + body-type scoring factor (Pro tier exclusive)
- Admin CRUD for retailers & guide items
- Stripe customer portal for subscription management (cancel / change tier)
- Email receipts via Resend or SendGrid

### P2
- Price tracking & inventory signals per retailer
- Shareable sourcing-brief PDF export
- Executive usage analytics dashboard
- Multi-user Enterprise accounts with sourcing standards library

## Next Tasks
1. Split server.py into modular routers (auth, payments, source, guides)
2. Add Stripe customer portal + cancel subscription flow
3. Add scheduled task to reconcile `subscription_tier` with `current_period_end`
4. Wire affiliate integration behind "View items"
