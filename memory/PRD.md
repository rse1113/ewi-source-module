# Executive Wardrobe Intelligence (EWI) - PRD

## Original Problem Statement
Build a luxury-grade application that generates custom corporate wardrobe systems and outfit recommendations for high-income professionals (law, finance, consulting, corporate leadership). The app must reflect a white-glove, institutional, luxury brand tone with dark-mode default.

## Architecture
- **Backend**: FastAPI + MongoDB + OpenAI GPT-5.2 (via emergentintegrations)
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: JWT with httpOnly cookies, bcrypt password hashing
- **PDF**: fpdf2 for luxury dark-mode PDFs
- **Payments**: Stripe via emergentintegrations (test mode)
- **Storage**: Emergent Object Storage for closet images

## User Personas
1. **Senior Executives** ($500K+): C-Suite, Board Members - need institutional presence
2. **Senior Professionals** ($200K-500K): Partners, MDs - need authority signaling
3. **Rising Professionals** ($100K-200K): Associates, VPs - need career-appropriate guidance

## Core Features (Implemented)
- [x] JWT Authentication (login/register/logout) with brute force protection
- [x] Wardrobe Guide Generator (AI-powered, 8 input fields)
- [x] Outfit Generator Engine (daily outfit recommendations)
- [x] AI Outfit Visualization (GPT Image 1)
- [x] PDF Download (dark luxury aesthetic)
- [x] Dashboard with Quick Outfit widget + guide/outfit history
- [x] Digital Closet with Object Storage image uploads
- [x] User Profile with preferences (temp unit, formality, dress code)
- [x] Fahrenheit/Celsius toggle
- [x] EWI Branding (custom logo)
- [x] Subscription Tiers with Stripe (Free / Individual / Corporate)
- [x] Feature Gating by subscription tier

## Subscription Tiers (v1.3 - Apr 2026)

| Tier | Monthly | Annual | Features |
|---|---|---|---|
| Free | $0 | $0 | Quick Outfit Widget only |
| Individual | $19.99/mo | $199.99/yr | Full access: Wardrobe Generator, Outfit Engine, Digital Closet, PDF Export, AI Visualizations |
| Corporate | $49.99/mo | $499.99/yr | Everything in Individual + White-Label Branding + Client Management (CRM) + Priority Support |

### 7-Day Free Trial
- New users automatically receive a 7-day Individual tier trial upon registration
- Trial grants full Individual features (wardrobe generator, outfit engine, digital closet, PDF export, AI visualizations)
- Dashboard shows trial banner with days remaining + "Upgrade Now" CTA
- Pricing page shows "7-Day Free Trial" badge for unauthenticated visitors
- Profile page shows trial end date and "Subscribe to Keep Access" link
- After 7 days, user reverts to free tier

### Stripe Integration
- Checkout sessions via emergentintegrations StripeCheckout
- Payment status polling on success page
- Webhook endpoint for async payment events
- `payment_transactions` collection tracks all transactions
- User `subscription` field stores active tier, billing cycle, expiry

### Feature Gating
- Free users see lock icons on premium features in Dashboard
- Dashboard cards link to /pricing for free-tier users
- Profile page shows subscription status and upgrade CTA

## Prioritized Backlog

### P1 (High Value)
- Save outfit "looks" / history to user profile
- Export Digital Closet inventory to PDF

### P2 (Nice to Have)
- CRM for client management (stylists) — Corporate tier
- White-label guides for firms — Corporate tier
- API for HR onboarding systems

### P3 (Future)
- Shareable client links
- Email notifications
- Google Analytics integration (user has Measurement ID pending)

## Key API Endpoints
- Auth: POST /api/auth/register, /login, /logout, /refresh; GET /api/auth/me
- Guides: POST /api/wardrobe/generate; GET /api/wardrobe/guides; GET /api/wardrobe/guides/{id}; GET /api/wardrobe/guides/{id}/pdf; DELETE /api/wardrobe/guides/{id}
- Outfits: POST /api/outfit/generate; GET /api/outfit/history; GET /api/outfit/{id}; POST /api/outfit/{id}/regenerate-image
- Profile: GET /api/user/profile; PUT /api/user/profile
- Closet: POST /api/closet/items; GET /api/closet/items; GET/PUT/DELETE /api/closet/items/{id}; POST /api/closet/items/{id}/image; GET /api/closet/items/{id}/image; GET /api/closet/stats
- Subscriptions: GET /api/subscriptions/packages; GET /api/subscriptions/current; POST /api/subscriptions/checkout; GET /api/subscriptions/status/{session_id}; POST /api/webhook/stripe

## DB Collections
- `users`: email, password_hash, name, role, preferences, subscription
- `wardrobe_guides`: user_id, input_data, guide_content, created_at
- `outfits`: user_id, input_data, outfit_content, outfit_image, created_at
- `closet_items`: user_id, name, item_type, color, formality, season, brand, notes, image_path
- `payment_transactions`: session_id, user_id, email, package_id, tier, billing, amount, currency, payment_status, status, subscription_activated
- `login_attempts`: identifier, count, last_attempt
