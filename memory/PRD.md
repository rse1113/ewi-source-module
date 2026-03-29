# Executive Wardrobe Intelligence (EWI) - PRD

## Original Problem Statement
Build a luxury-grade application that generates custom corporate wardrobe systems and outfit recommendations for high-income professionals (law, finance, consulting, corporate leadership). The app must reflect a white-glove, institutional, Hermès-level brand tone.

## Architecture
- **Backend**: FastAPI + MongoDB + OpenAI GPT-5.2 (via emergentintegrations)
- **Frontend**: React + Tailwind CSS + Shadcn UI
- **Auth**: JWT with httpOnly cookies, bcrypt password hashing
- **PDF**: fpdf2 for luxury dark-mode PDFs

## User Personas
1. **Senior Executives** ($500K+): C-Suite, Board Members - need institutional presence
2. **Senior Professionals** ($200K-500K): Partners, MDs - need authority signaling
3. **Rising Professionals** ($100K-200K): Associates, VPs - need career-appropriate guidance

## Core Requirements (Static)
- [x] JWT Authentication (login/register/logout)
- [x] Wardrobe Guide Generator (AI-powered, 8 input fields)
- [x] Outfit Generator Engine (daily outfit recommendations)
- [x] PDF Download (dark luxury aesthetic)
- [x] Dashboard with guide/outfit history
- [x] Luxury dark mode UI (#0a0a0a, #141414 palette)

## What's Been Implemented (v1.0) - Jan 2026
- Complete auth system with brute force protection
- AI wardrobe guide generation via GPT-5.2
- AI outfit recommendations via GPT-5.2
- PDF export with luxury dark theme
- Full CRUD for guides and outfits
- Responsive landing page with editorial imagery
- Protected dashboard with history
- Form validation and error handling

## Prioritized Backlog
### P0 (Critical)
- All core features implemented ✓

### P1 (High Value)
- Digital Closet (upload/tag wardrobe items)
- Outfit visualization with AI images
- Saved outfit "looks" for quick reference

### P2 (Nice to Have)
- CRM for client management (stylists)
- White-label guides for firms
- API for HR onboarding systems
- Subscription tiers (Individual/Corporate)
- Shareable client links

## Next Tasks
1. Digital Closet feature with object storage
2. AI image generation for outfit visualization
3. User profile settings page
4. Email notifications for new features

## Update - Jan 2026 (v1.1)
### New Features Added
- **Quick Outfit Widget**: One-click outfit generation from dashboard (2-step: occasion → weather)
- **AI Outfit Visualization**: GPT Image 1 generates editorial-style flat lay images of recommended outfits
- **Regenerate Image**: Ability to regenerate outfit images on demand
- Image displayed in:
  - Quick Outfit widget results
  - Outfit Generator results  
  - Outfit View page with regenerate button

### Technical Updates
- Backend: Added OpenAIImageGeneration integration for GPT Image 1
- New endpoint: POST /api/outfit/{id}/regenerate-image
- outfit_image field (base64 PNG) added to outfit responses
- Fixed PDF generation error handling for edge cases

## Update - Jan 2026 (v1.2)
### New Features Added

**1. User Profile Page** (`/profile`)
- Display name editing
- Temperature unit preference (°C / °F) with visual toggle buttons
- Default formality level slider (1-10)
- Default dress code preference
- Settings synced to localStorage and backend

**2. Digital Closet** (`/closet`)
- Create/Edit/Delete wardrobe items
- Item properties: name, type, color, formality, season, brand, notes
- Image upload for each item (using object storage)
- Filter by item type and color
- Stats overview showing count by item type
- Image preview in grid cards

**3. Dashboard Updates**
- Added Closet and Settings navigation links in header
- Added Digital Closet as third quick action card
- Three-column layout for quick actions

### Technical Updates
- Object storage integration via Emergent integrations
- New endpoints: /api/user/profile, /api/closet/*
- Image upload with 5MB limit, supported formats: jpg, png, gif, webp
