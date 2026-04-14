# Executive Wardrobe Intelligence (EWI) - Product Requirements Document

## Problem Statement
Build a luxury-grade application that generates custom corporate wardrobe systems and outfit recommendations for high-income professionals. Primary features include a Custom Corporate Outfit Guide Generator, an Outfit Generator Engine, a Digital Closet, and Subscription Tiers (Individual & Corporate) with Stripe Live integration.

## Architecture
- **Frontend**: React + Tailwind CSS + Shadcn UI (port 3000)
- **Backend**: FastAPI + MongoDB (port 8001)
- **Auth**: JWT token-based (localStorage + Authorization: Bearer)
- **API Routing**: Relative `/api/...` paths via Axios instance (`src/utils/api.js`)
- **Payments**: Stripe (LIVE key) with promo code support
- **AI**: OpenAI GPT-5.2 (text) + Gemini Nano Banana (images) via Emergent LLM Key
- **Storage**: Emergent Object Storage (Digital Closet images)
- **PDF**: fpdf2 (ReportLab-style PDF generation)

## Completed Features
- [x] JWT Authentication (token-based, localStorage)
- [x] AI-Powered Wardrobe Guide Generator with PDF Export
- [x] Outfit Generator Engine
- [x] Quick Outfit Widget
- [x] Digital Closet with Object Storage
- [x] Subscription Tiers (Individual $19.99/mo, $199.99/yr & Corporate $49.99/mo, $499.99/yr)
- [x] 7-Day Free Trial for new users
- [x] Stripe Live integration with promo code EWIVIP
- [x] Custom landing page with executive imagery
- [x] Download PDF functionality (verified Apr 14, 2026)

## Backlog (Prioritized)
- P2: Export Digital Closet inventory to PDF
- P2: Save outfit "looks" / history to user profile
- P3: CRM for client management
- P3: White-label guides for firms
- P3: API for HR onboarding systems
- P3: Google Analytics Integration (if requested)

## Key Endpoints
- POST `/api/auth/login`, `/api/auth/register`, `/api/auth/refresh`
- POST `/api/wardrobe/generate`
- GET `/api/wardrobe/guides`, `/api/wardrobe/guides/{id}`, `/api/wardrobe/guides/{id}/pdf`
- POST `/api/subscriptions/checkout`, `/api/subscriptions/webhook`
- GET `/api/subscriptions/current`

## DB Schema
- `users`: {email, hashed_password, name, role, profile_preferences, subscription_tier, is_trial, trial_days_remaining}
- `payment_transactions`: {user_id, stripe_session_id, amount, status, tier}
- `wardrobe_guides`: {user_id, input_data, guide_content, created_at}
