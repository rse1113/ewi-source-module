# EWI Source — Migration Brief (for the agent in the live-app workspace)

**Source workspace preview URL (reference only — do NOT copy this value anywhere):**
`https://64394840-ac83-4522-a322-f80516b95b32.preview.emergentagent.com`

This brief is for the agent that will merge this EWI Source module into the live
EWI codebase that serves `execwardrobeintel.com`. Follow it precisely.

---

## 1. Environment Variables

### Backend (`/app/backend/.env`)
Add (do NOT remove/overwrite anything that's already there):
```
STRIPE_API_KEY="sk_test_emergent"
```
Swap to the user's real Stripe live key (`sk_live_...`) only when they explicitly
ask to accept live payments. Keep `MONGO_URL`, `DB_NAME`, `CORS_ORIGINS`
exactly as the live app has them.

### Frontend (`/app/frontend/.env`)
Do NOT overwrite `REACT_APP_BACKEND_URL` — the live app already has its own.

---

## 2. Backend Dependencies

`/app/backend/requirements.txt` must include (add only if missing):
- `httpx>=0.25.0` (for Emergent OAuth session exchange)
- `emergentintegrations` (for Stripe; install via
  `pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/`)

All other requirements are already standard FastAPI/Motor.

---

## 3. Frontend Dependencies

No new npm packages needed. Everything uses the existing `shadcn/ui`,
`lucide-react`, `react-router-dom`, `axios`, `sonner`, and `tailwindcss` stack.

If the live app uses different UI primitives, map shadcn components to the
equivalent ones already in the live app (Dialog, DropdownMenu, Select, Input,
Label are the ones used).

---

## 4. New / Modified Files (copy from the pushed GitHub branch)

### Backend
| File | Action | Purpose |
|---|---|---|
| `backend/server.py` | **MERGE** — do not blindly overwrite. Port the new models, seed data, scoring, auth, and payments sections alongside the live app's existing routes. | EWI Source core + auth + payments |

Key sections to port from this repo's `server.py`:
- Model classes: `Retailer`, `GuideItem`, `SourceSearchRequest`, `ScoreBreakdown`, `RetailerRecommendation`, `SourceSearchResponse`, `SaveSourceRequest`, `SavedSource`, `BookmarkRequest`, `Bookmark`, `SessionExchangeRequest`, `User`, `CheckoutCreateRequest`, `CheckoutCreateResponse`, `PaymentStatusResponse`
- Seed constants: `RETAILERS_SEED` (10 items), `GUIDES_SEED` (6 items) — **if the live app already has guide data, merge rather than duplicate**
- Scoring: `FIT_NEIGHBORS`, `STYLE_NEIGHBORS`, `score_retailer()`, `build_rationale()`
- Seed function: `seed_data()` registered in `@app.on_event("startup")`
- Auth helpers: `_resolve_session_token`, `get_current_user`, `_user_tier`, `_unlock_count`
- Auth routes: `/api/auth/session`, `/api/auth/me`, `/api/auth/logout`
- Payment routes: `/api/payments/checkout`, `/api/payments/status/{session_id}`, `/api/webhook/stripe`
- `SUBSCRIPTION_PACKAGES` dict (server-side-only amounts — never accept from frontend)
- Source routes: `/api/source/search`, `/api/source/guide/{guide_id}` (these return tier-gated results — free=top 2 full + 3 locked, source/pro=all 5 unlocked)
- CRUD routes (auth-aware): `/api/retailers`, `/api/retailers/{id}`, `/api/guides`, `/api/guides/{id}`, `/api/saved-sources` (POST/GET/DELETE), `/api/bookmarks` (POST/GET/DELETE)
- CORS middleware uses `allow_origin_regex=".*"` with `allow_credentials=True` when `CORS_ORIGINS='*'` — keep this logic

### Frontend — NEW files (copy verbatim)
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/lib/api.js` (if live app already has this, **merge** — don't overwrite; ensure `withCredentials: true` is set on the axios instance)
- `frontend/src/pages/AuthCallback.jsx`
- `frontend/src/pages/Login.jsx`
- `frontend/src/pages/PaymentSuccess.jsx`
- `frontend/src/pages/SourcePage.jsx`
- `frontend/src/pages/GuidesPage.jsx` (only if the live app doesn't already have a guides listing; if it does, just add the new data model fields)
- `frontend/src/pages/GuideDetailPage.jsx` (**critical for "View via EWI Source" button** — merge the SourcingDialog trigger into the live app's existing guide-detail page rather than replacing it)
- `frontend/src/pages/SavedPage.jsx`
- `frontend/src/pages/PricingPage.jsx`
- `frontend/src/components/source/RetailerCard.jsx`
- `frontend/src/components/source/ScoreBar.jsx`
- `frontend/src/components/source/SearchForm.jsx`
- `frontend/src/components/source/SourcingDialog.jsx`

### Frontend — MERGE points (do NOT overwrite)
- `frontend/src/App.js` — add these routes alongside the live app's existing routes: `/source`, `/guides/:guideId` (already exists? then add button inside), `/saved`, `/pricing`, `/login`, `/auth/callback`, `/payment/success`. Wrap the app in `<AuthProvider>` if not already auth'd, and add the synchronous `session_id=` fragment detection in `AppRouter` (see this repo's App.js).
- `frontend/src/components/layout/Navbar.jsx` — add nav links: Source, Guides, Saved, Pricing. Add the user avatar/dropdown + tier badge + Sign In link, using the `useAuth()` hook.
- `frontend/src/index.css` — add the Fraunces + Manrope font variables and the `.font-serif-display`, `.ewi-card`, `.ewi-rule`, `.ewi-link`, `.ewi-grain` utility classes from this repo's index.css. The live app's existing dark-mode tokens can stay — just append, don't replace.
- `frontend/public/index.html` — add the Google Fonts preconnect + stylesheet link for `Fraunces` and `Manrope`.

### Existing guide-items integration
If the live app already has a guides/items data model, add a button in the live guide-detail page that opens `<SourcingDialog guide={guideObj} />`. The SourcingDialog only needs these fields on the passed guide object:
```js
{ id, title, subtitle, category, fit_target, style_target, price_min, price_max }
```
If the live app's guide model uses different field names, either rename in the guide-detail mapping, or add a thin `toEwiGuide(liveGuide)` helper.

---

## 5. MongoDB Collections (auto-created by the backend)

The following collections are used. All use `id` (string UUID) as the primary
key; MongoDB `_id` is always excluded from API responses.

- `retailers` — seeded on startup (10 items)
- `guide_items` — seeded on startup (6 items; **do NOT overwrite if the live app already has a guides collection with a different schema — rename one of them**)
- `sourcing_queries` — log of each search for analytics
- `saved_sources` — user's saved sourcing results
- `bookmarks` — user's bookmarked retailers
- `users` — created on first Emergent Google Auth login
- `user_sessions` — 7-day session tokens
- `payment_transactions` — Stripe checkout sessions + their applied state

Recommended indexes (add if the live app's infra permits):
- `users.email` (unique)
- `user_sessions.session_token` (unique)
- `bookmarks.user_id + retailer_id` (unique)
- `payment_transactions.session_id` (unique)

---

## 6. Auth Integration Decision

If the live app already has its own auth (JWT, custom, Firebase, etc.):
- **Option A (recommended for continuity)**: Ask the user if they want to replace it with Emergent Google Auth (one-click Google sign-in) which this module was built for. If yes, follow the Emergent Auth playbook exactly.
- **Option B**: Keep the existing auth. In that case, replace the `get_current_user` helper in the ported `server.py` with a shim that reads the live app's existing session/JWT and returns the same `user` dict shape (`{user_id, email, subscription_tier, current_period_end, ...}`). All new endpoints already call `get_current_user` so everything else will Just Work.

Do NOT silently ship both auth systems — confirm with the user first.

---

## 7. Stripe Integration Decision

This module uses `emergentintegrations.payments.stripe.checkout` in test mode
(`sk_test_emergent`). To ship to production:

1. Confirm with user which Stripe account to use.
2. Swap `STRIPE_API_KEY` to their `sk_live_...` key.
3. Have them create Stripe Products + Prices in their Stripe Dashboard for
   the two tiers ($19/mo Source, $39/mo Pro). They should also enable the
   subscription feature in Stripe if they want recurring billing — the
   current implementation uses one-off checkouts that grant 30 days of access
   (simple, ships fast), which is intentional for MVP. Upgrading to real
   recurring subscriptions later means switching to a real `stripe_price_id`.
4. Set up the webhook endpoint `/api/webhook/stripe` in Stripe Dashboard →
   Developers → Webhooks. Point it at `https://execwardrobeintel.com/api/webhook/stripe`.

---

## 8. Tier Gating — UX Contract

`/api/source/search` and `/api/source/guide/{id}` return:
```json
{
  "query_id": "uuid",
  "tier": "free" | "source" | "pro",
  "unlocked_count": 2 | 5,
  "results": [
    {
      "retailer": { ... },
      "score": { ... } | null,
      "total_score": 91,
      "rationale": "..." | null,
      "locked": false | true
    }
  ]
}
```
- Free tier: first 2 results have score & rationale populated and `locked: false`; ranks 3–5 have `score: null`, `rationale: null`, `locked: true` (but retailer name, price range, and `total_score` are still visible to drive conversion).
- Source / Pro tier: all 5 are unlocked.

The `<RetailerCard>` component renders a distinct blurred / shimmer + "Unlock" CTA variant when `locked=true`.

---

## 9. Testing

After merge + deploy, run these smoke checks:
```bash
API=https://execwardrobeintel.com

# Seeded data
curl -s "$API/api/retailers" | jq 'length'   # expect 10
curl -s "$API/api/guides" | jq 'length'      # expect >= 6

# Free-tier gating
curl -s -X POST "$API/api/source/search" -H "Content-Type: application/json" \
  -d '{"item_type":"blazer","price_min":200,"price_max":900,"fit":"tailored","style":"modern"}' \
  | jq '{tier, unlocked_count, locked_ranks: [.results[] | .locked]}'
# expect tier=free, unlocked_count=2, locked_ranks=[false,false,true,true,true]

# Auth (no session)
curl -s -o /dev/null -w "%{http_code}\n" "$API/api/auth/me"   # expect 401

# Stripe checkout requires auth
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/api/payments/checkout" \
  -H "Content-Type: application/json" -d '{"package_id":"source","origin_url":"'$API'"}'
# expect 401
```

For authenticated tests, seed a fake session directly in MongoDB — see
`/app/auth_testing.md` in the source repo.

---

## 10. What this module does NOT include (yet — user-deferred)

- Real recurring Stripe subscriptions (currently: 30-day one-off access per checkout)
- Stripe customer portal (cancel / change tier self-service)
- Scheduled DB sweep for expired subscriptions (currently only enforced in read path)
- Affiliate / retailer API integration behind the "View items" CTA button
- Body-type optimisation scoring factor (Pro-tier exclusive)
- Admin CRUD for retailers & guide items

These are all in the Phase 3 backlog in `/app/memory/PRD.md`.

---

## 11. Final checklist before calling `finish`

- [ ] All new routes registered under `/api` prefix
- [ ] `STRIPE_API_KEY` set in backend `.env`
- [ ] Backend service restarted (`sudo supervisorctl restart backend`)
- [ ] Frontend loads at `/source`, `/guides`, `/pricing`, `/login`
- [ ] "View via EWI Source" button renders inside the existing guide-detail page
- [ ] Free anonymous query returns 2 unlocked + 3 locked results
- [ ] Bearer-token query for a `subscription_tier='source'` seeded user returns 5 unlocked
- [ ] `POST /api/payments/checkout` returns a Stripe Checkout URL
- [ ] Full backend test pass (carry over `/app/backend/tests/test_ewi_source.py`,
  `test_auth_payments_phase2.py`, `test_phase2_retest_fixes.py` from source repo)

Good luck. — EWI Source Module build, Phase 1 + Phase 2, Feb 2026.
