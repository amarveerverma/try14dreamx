# DreamX — Frontend Architecture & UX Specification

- **Document:** `docs/fronted.md.md`
- **Product:** DreamX — Outcome-Accountable Career Success Marketplace
- **Version:** 3.0 (Synchronized with live `PRD V3.0`, 5-Phase Career Improvement Engine & Stitch `Student Portal Dashboard`)
- **Target Market & Localization:** India-first (`INR / ₹`, stored internally as integer paise) · Display timezone `Asia/Kolkata (IST)`
- **Framework Stack:** Next.js App Router + TypeScript + Tailwind CSS v4 + Framer Motion + Supabase SSR/RLS + Razorpay Route (`80/20` split) + Google Gemini API + Google Calendar/Meet + Vercel

---

## 1. Document Purpose & Precedence Rules

### 1.1 Purpose
This specification is the single frontend source of truth for engineers and AI UI generators (including **Google Stitch** and **Antigravity**) describing how DreamX is structured, styled, navigated, and wired in `c:\try14`.

It ensures every generated preview and implemented React screen:
1. Matches **exact current App Router pages, tabs, pricing, and workflows** in the repository.
2. Enforces **locked navigation shells** so Student, Mentor, and Admin portals never drift across screens or Stitch prompts.
3. Preserves all backend invariants (Supabase RLS, `80/20` non-dilutive commission math, `48h` deliverable SLA, Anonymous Mode masking, and the 15 AI Governance rules).

### 1.2 Requirement Status Labels

| Label | Meaning |
| :--- | :--- |
| **LIVE / CONFIRMED** | Implemented in the live Next.js + Supabase codebase (`PRD V3.0`) |
| **PHASE 1–5 ENGINE** | Shipped DreamX Career Improvement Engine modules (Verdicts, Briefs, Async Roast, Fix Verify, Fairness, DPDP, Anonymous Mode) |
| **DESIGN SPEC** | Canonical visual and motion guidelines (`Calm Horizon`, `Frontend.md`, `Editorial Pink V3.0 Admin`) |
| **GATED / FUTURE** | Features behind `admin/launch-gates` (e.g., Cloudflare R2 direct video upload adapter beyond external links) |

### 1.3 Core Frontend Objectives
DreamX is **not** a generic mentor directory. Every portal surface communicates:
1. **Direction:** What to fix next based on verified rubrics and career stage.
2. **Trust:** 3-Check mentor accreditation, AI qualification, and public ratings **visible from Review #1**.
3. **Progress:** Evidence-backed 8-Dimension Career Readiness and actionable Career Journey micro-steps.
4. **Accountability:** Transparent `80/20` escrow split, `T-10m` Meet unlock gates, `48h` deliverable SLAs, 1h+ reschedule protections, and full refund-status steppers.

---

## 2. Core Experience & AI Governance Principles

1. **Goal-First, Not Catalogue-First:** Candidates start with their target role, stage, and blocker; DreamX maps goals to `S01–S10`, async `A01–A04`, or follow-up `V01`.
2. **Same-Day Uber-Style Booking & Multi-Window Dispatch:** Once a mentor passes accreditation and activates availability, students can book **same-day or upcoming IST slots immediately** (no forced 24h artificial lead-time lock). Smart Match Dispatch sends **2–3 candidate-preferred IST windows** so the mentor selects an exact window (`Confirm & Claim Selected Slot`).
3. **Commercial Non-Dilution (`80/20` Split):** Mentors always earn **80% of the approved service list price** (`PLATFORM_COMMISSION_PERCENT = 20`, `MENTOR_PAYOUT_PERCENT = 80`). Membership discounts (`Pro 5%`, `Elite 10%`), custom bundle discounts (`5%`), referral credits, and launch promo coupons (`min_order >= ₹499`) are **100% absorbed by DreamX**.
4. **Visible Quality From Day One:** Public numeric ratings appear immediately once `review_count >= 1` (`PUBLIC_MENTOR_DISPLAY_RULES.minReviewsBeforeShowingRating = 1`), decoupled from Hire/No-Hire session verdicts via Blind Two-Way Feedback.
5. **15 AI Governance Guardrails:**
   - AI **never** issues final Hire / No-Hire verdicts or mutates readiness scores without human mentor/verified evidence.
   - AI **never blocks** mentor report submission — the **AI Report Quality Co-Pilot** is an optional button (`Run AI Quality Co-Pilot`) with one-click **`Keep My Wording`** override tracking.
   - AI moderation/analyst tools (`comm-monitor`, `mentor-analyst`, `/admin/trust-ai`) are **advisory only**; zero automated mentor suspensions or financial penalties occur without human admin confirmation and written rationale.
   - Student AI context (`buildStudentAiContext`) is PII-stripped (excludes name, email, phone, and payment IDs) and respects DPDP user consent.

---

## 3. Repository Architecture & Live Route Inventory

### 3.1 Live Technology Stack
- **Framework:** Next.js App Router (`React 19`, TypeScript strict mode)
- **Styling & Motion:** Tailwind CSS v4 (`src/app/globals.css`), Framer Motion (`<MotionConfig reducedMotion="user">` in `MotionProvider`), `canvas-confetti` celebrations
- **Auth & DB:** Supabase SSR cookies + PostgreSQL + RLS + RPCs (`src/lib/supabase/*`)
- **Payments:** Razorpay Route (`₹` INR, integer paise, webhooks, refund tracking)
- **AI & Comms:** Google Gemini API (`src/lib/assessment/gemini-evaluator.ts`), Resend transactional email, Google Calendar/Meet (`T-10m` gated URLs)

### 3.2 Complete Live App Router Map (`src/app/`)

```text
src/app/
├── page.tsx                              # 9-section interactive Landing Page (Marketing + Motion Bento + Pricing + Studio)
├── how-it-works/page.tsx                 # Outcome-Accountable Loop walkthrough
├── services/
│   ├── page.tsx                          # Full Catalog (S01–S10, Async A01–A04, V01 explanation)
│   └── [slug]/page.tsx                   # Service detail + Escrow & deliverable spec
├── mentors/
│   ├── page.tsx                          # Verified Mentor Discovery & filters
│   └── [id]/page.tsx                     # Mentor Public Profile + Review #1 visible rating + Direct Booking
├── become-a-mentor/page.tsx              # Mentor recruitment landing
├── membership/page.tsx                   # Free (₹0) / Pro (₹199/mo · ₹149/mo annual) / Elite (₹399/mo · ₹349/mo annual)
├── privacy/page.tsx                      # DPDP Act 2023 Compliance & Privacy Policy
├── refunds/page.tsx                      # Cancellation (>=1h reschedule / <1h policy) & Refund Policy
├── terms/page.tsx                        # Terms of Service & 80/20 Escrow Governance
│
├── login/page.tsx                        # Unified Auth Desk (Email/Password + OAuth)
├── signup/page.tsx                       # Role-aware signup (Student / Mentor)
├── verify-email/page.tsx                 # Email/OTP confirmation
├── forgot-password/page.tsx              # Password recovery request
├── reset-password/page.tsx               # Token reset
│
├── dashboard/                            # Student Portal Shell (StudentPortalShell.tsx via ?tab= or subroutes)
│   ├── page.tsx                          # Overview (matches StudentPortalShell tabs)
│   ├── onboarding/page.tsx               # 8-Step Candidate Onboarding Wizard
│   ├── bookings/page.tsx                 # My Bookings, Pre-Session Briefs, Cancel/Reschedule Stepper, Chat
│   ├── readiness/page.tsx                # 8-Dimension Career Readiness Matrix & Audit Log
│   ├── journey/page.tsx                  # Career Journey Milestones & AI Micro-Tasks
│   ├── reports/page.tsx                  # Verdicts, Top-3 Weaknesses, Blind Rating, Async Playback, V01 Fix Verify
│   └── settings/page.tsx                 # Profile, Password Change (Old -> New), DPDP Privacy Centre (?tab=privacy)
│
├── mentor/                               # Mentor Console Shell (14-tab /mentor/page.tsx + dedicated deep routes)
│   ├── page.tsx                          # Unified 14-Tab Mentor Operating System Shell
│   ├── login/page.tsx                    # Mentor-dedicated Auth entry
│   ├── onboarding/page.tsx               # 10-Step Mentor Accreditation & AI Qualification Wizard
│   ├── interview/[serviceCode]/page.tsx  # Live AI Service Qualification Interview (S01–S10 / A01–A04)
│   ├── verification/page.tsx             # 3-Check Verification & Evidence Vault
│   ├── dispatch/page.tsx                 # Smart Match Wave 1/2 + Async Roast Queue
│   ├── availability/page.tsx             # Mon–Sun IST Schedule & Same-Day Instant Toggle
│   ├── sessions/page.tsx                 # Live Session Console + Booking Chat Drawer
│   ├── earnings/page.tsx                 # 80/20 Nodal Escrow Ledger & GST/TDS Export
│   └── profile/page.tsx                  # Public Mentor Slug & Bio Preview
│
└── admin/                                # Editorial Pink V3.0 Admin Control Center (src/app/admin/layout.tsx)
    ├── page.tsx                          # Mission Control (KPIs, 7-Day Velocity Chart, Live Movements)
    ├── login/page.tsx                    # Admin RBAC Auth Gate
    ├── verification/page.tsx             # 3-Check Mentor Trust & Dual-Control Service Approvals
    ├── students/page.tsx                 # Student Cohorts, 8D Readiness & DPDP Privacy Consents
    ├── bookings/page.tsx                 # Direct, Smart Match Waves, Pre-Briefs, Anonymous & Async SLAs
    ├── services/page.tsx                 # S01–S10, A01–A04, V01 CMS & Pricing
    ├── coupons/page.tsx                  # Non-Stacking Promo Coupons (min_order >= ₹499) & Growth Rewards
    ├── disputes/page.tsx                 # 80/20 Payments, Refund Arbitration & Audited Anonymous Unmasking
    ├── advancement/page.tsx              # 25-Session Advancement & Custom Pricing Approval Desk
    ├── launch-gates/page.tsx             # API Health Telemetry, Webhooks & PRD V3.0 Gates
    ├── trust-ai/page.tsx                 # AI Trust & Performance Analyst (Human-Confirmed Alerts)
    ├── audit/page.tsx                    # Immutable SHA-256 Audit Logs & CSV Export
    └── pilot/page.tsx                    # Pilot Acceptance Scorecard (P14)
```

---

## 4. Information Architecture & Locked Global Chrome (Stitch & Code Reference)

> **CRITICAL RULE FOR AI / STITCH GENERATION:** Every screen inside the same portal MUST render the **exact locked vertical sidebar and single-row top utility bar** specified below. Never invent extra horizontal tab bars in `<header>` or drop navigation items.

### 4.1 Public Website Header (`src/components/layout/Header.tsx`)
Sticky glassmorphic pill navbar (`⌘K` Command Palette trigger):
`How it works` (`/how-it-works`) · `Explore Services` (`/services`) · `Find Mentors` (`/mentors`) · `Membership` (`/membership`) · `Become a Mentor` (`/become-a-mentor`) · `Sign In` (`/login`) · `Get Started Free` (`/signup`).

### 4.2 Student Portal Navigation (`11` Sidebar Destinations — `StudentPortalShell.tsx`)
1. `Overview` (`overview`)
2. `Discover` (`discover`)
3. `Services` (`services`)
4. `My Bookings` (`bookings`) — badge: upcoming/active count
5. `Career Readiness` (`readiness`)
6. `Career Journey` (`journey`)
7. `Reports` (`reports`) — badge: undelivered / pending action count
8. `Membership` (`membership`)
9. `Refer & Earn` (`referrals`)
10. `Profile & Settings` (`settings`)
11. `Privacy & Data Control` (`privacy`)

### 4.3 Mentor Portal Navigation (`14` Destinations — LOCKED CHROME)
- **Fixed Left Vertical Sidebar (`240px`, `#FFFFFF`, `1px solid #E7E7EB`):**
  - **Brand Header:** Indigo `[DX]` square + `DreamX` + `MENTOR PORTAL` pill.
  - **Primary Nav Items (exact top-to-bottom order):**
    1. `Overview`
    2. `Verification` (green badge: `Verified` or status)
    3. `My Services` (gray badge: active count, e.g. `5 Active`)
    4. `Availability`
    5. `Smart Match` (indigo/amber badge: pending Wave offers count)
    6. `Bookings` (gray badge: upcoming confirmed bookings count)
    7. `Live Console`
    8. `Reports (48h)` (red badge: pending due reports count)
    9. `Earnings & Escrow`
    10. `Referrals & Badges`
    11. `Performance`
    12. `Advancement`
  - **Pinned Sidebar Footer (ALWAYS PRESENT):**
    - Live status widget: pulsing green dot + `Dispatch Ready` + switch + `Accepting Waves 1 & 2` (or applicant lock notice if unverified).
    - Mentor Identity block (`Display Name` + `Ex-Employer • Tier 1/2/3`).
    - Bottom utility links: `Support Desk` (tab #13) and `Settings` (tab #14).
- **Sticky `64px` Top Utility Bar (`#FFFFFF`, `1px solid #E7E7EB`):**
  - Strictly ONE horizontal row: Search input (`Jump or search bookings, candidates, offers (⌘K)`), single-line `Asia/Kolkata (IST) • HH:MM IST` live chip, Notification bell, Help `?` trigger, and unclipped Mentor profile avatar pill.
  - **Forbidden:** Zero duplicate horizontal sub-nav links in `<header>`.

### 4.4 Admin Control Center Navigation (`12` Sidebar Destinations — `src/app/admin/layout.tsx`)
Grouped into 3 operational sections under Editorial Pink V3.0 (`DreamX Admin` badge + `⌘K` Command Palette):
- **Operations:** `Mission Control` (`/admin`), `Mentors & Trust Verification` (`/admin/verification`), `Students & 8D Readiness` (`/admin/students`), `Bookings & Smart Match Waves` (`/admin/bookings`)
- **Commerce & Growth:** `Services, Plans & Bundles CMS` (`/admin/services`), `Coupons & Growth Rewards` (`/admin/coupons`), `Payments, Nodal Escrow & Disputes` (`/admin/disputes`), `Level-2 Advancement Desk` (`/admin/advancement`)
- **Trust, AI & System:** `AI Trust & Quality Analyst` (`/admin/trust-ai`), `APIs, Flags & Launch Gates` (`/admin/launch-gates`), `Immutable Audit Logs` (`/admin/audit`), `Pilot Acceptance Scorecard` (`/admin/pilot`)

---

## 5. Design Systems & Motion Primitives

### 5.1 Customer & Mentor Design System (`Calm Horizon` + `Frontend.md` Tokens)
- **Canvas & Surfaces:** Warm White `#FCF9F8` / `#FCFCFD` base canvas; Pure `#FFFFFF` structural cards; `#F7F7F8` / `#F9F9FB` recessed metric wells (`1px solid #E7E7EB` borders).
- **Brand Primary:** Indigo `#5145CD` / `#6366F1` (hover `#4F46E5`, tint `#E6E4FE` / `#EEF2FF`), Violet Accent `#8B5CF6` (subtle `#F5F3FF`, reserved for AI Co-Pilot & Smart Match indicators).
- **Semantic Status:** Verified / Settled Emerald `#16834A` / `#10B981`, Warning Amber `#A7670B` / `#F59E0B`, Info Slate Blue `#2864C5`, Danger Crimson `#BA1A1A` / `#EF4444`.
- **Typography:** `Inter` / `Plus Jakarta Sans` UI headings & prose + `JetBrains Mono` for IDs, SLA timers, INR/paise metrics (`tabular-nums`), and `⌘K` shortcuts.
- **Radii:** `8px` (`0.5rem`) buttons/inputs/pills, `16px` (`1rem`) cards, `9999px` status badges.

### 5.2 Screen-Wide Motion & Tactile Cursor (`components/ui/motion/`)
- Root wrapped in `<MotionConfig reducedMotion="user">`.
- Global `<CursorEffects />`: Rose-Pink (`#EC4899`) + Berry-Violet (`#A855F7`) ambient aura, interactive halo ring (expands on hover, shrinks on press), spark trail on fast sweeps, and tap ripple — automatically disabled on touch/coarse pointers and `prefers-reduced-motion: reduce`.
- Reusable primitives: `MotionCard` (subtle spotlight + `translateY(-2px)` lift), `TactileButton` (`scale(0.97)` press, `>= 44px` mobile hit targets), `PageTransition`, `AnimatedNumber`, `ShimmerSkeleton`, and `MotionTabs` (`layoutId`).

### 5.3 Admin Control Center Theme (`Editorial Pink V3.0` — `docs/admindesign.md`)
- Blush dot-grid canvas (`#FFF7FA`), Pure `#FFFFFF` cards (`1px solid #F5DCE8`), Rose-Pink `#EC4899` primary actions, Berry-Violet `#A855F7` AI/Wave 2 indicators, Deep Plum Ink `#1E1B2E` headings.

---

## 6. Public Marketing, Service Catalog, Membership & Onboarding

### 6.1 Marketing Landing Page (`src/app/page.tsx` & `src/components/landing/`)
9 interactive sections in `INR (₹)` and `IST`:
1. Sticky glassmorphic navbar + `⌘K` palette.
2. `HeroPipelineSection`: Clickable goal-switcher pills + 3-stage animated SVG flow (`Goal Input -> 14-Dim Smart Match -> IST Google Meet + Razorpay Escrow`) + mentor company marquee.
3. `ProductShowcaseSection`: Interactive browser preview with live `Run AI Match` processing animation.
4. `MotionBentoSection`: 6-card Bento Grid (Smart Match scanner, word-by-word **Resume X-Ray**, 8-Dim Career Score, 10-Step Verification badges, interactive Service Switcher, Escrow + IST Meet).
5. `PrepModeAndStudioSection`: Mode switcher (`Quick Audit` | `Deep Review` | `Mock Sprint` | `Full Placement`) + 3-column Career Studio with interactive weekly-hours & budget sliders.
6. `LivePulseSection`: Dark `#0F172A` canvas signal waveform + pauseable live match ticker.
7. `WeeklyCalendarSection`: Interactive Mon–Sun IST session schedule preview.
8. `PricingFaqModalSection`: `Free ₹0` / `Pro ₹199` (`₹149` annual) / `Elite ₹399` (`₹349` annual) + FAQ accordion + `canvas-confetti` booking preview modal.

### 6.2 Canonical Service Catalog (`src/config/services.ts` — Exact Live SKUs)

| SKU | Display Title | Category | Format & Duration | List Price (INR) | Mentor 80% Net | Platform 20% |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `S01` | Resume Review (Line-by-Line Teardown) | Resume & Profile | Async Video & PDF · 45m | ₹599 | ₹479 | ₹120 |
| `S02` | ATS Resume Optimization | Resume & Profile | Async Video & PDF · 45m | ₹799 | ₹639 | ₹160 |
| `S03` | LinkedIn Profile Review | Resume & Profile | Async Video & PDF · 30m | ₹499 | ₹399 | ₹100 |
| `S04` | Portfolio & GitHub Review | Resume & Profile | Async Video & PDF · 45m | ₹599 | ₹479 | ₹120 |
| `S05` | Behavioral Mock Interview (STAR) | Interview Prep | 1:1 Live Simulation · 60m | ₹799 | ₹639 | ₹160 |
| `S06` | Technical Mock Interview (DSA / HLD) | Interview Prep | 1:1 Live Simulation · 60m | ₹1,499 | ₹1,199 | ₹300 |
| `S07` | Hiring Manager Mock | Interview Prep | 1:1 Live Simulation · 60m | ₹1,299 | ₹1,039 | ₹260 |
| `S08` | Salary Negotiation Advisory | Career Strategy | 1:1 Live Consultation · 45m | ₹999 | ₹799 | ₹200 |
| `S09` | Career Roadmap Session | Career Strategy | 1:1 Live Consultation · 60m | ₹899 | ₹719 | ₹180 |
| `S10` | Promotion Strategy | Career Strategy | 1:1 Live Consultation · 45m | ₹799 | ₹639 | ₹160 |
| `A01` | Async Resume Roast & Fix | Resume & Profile | Slot-Free Async · 48h SLA | ₹199 | ₹159 | ₹40 |
| `A02` | Async LinkedIn Roast & Fix | Resume & Profile | Slot-Free Async · 48h SLA | ₹199 | ₹159 | ₹40 |
| `A03` | Async Portfolio & GitHub Roast | Resume & Profile | Slot-Free Async · 48h SLA | ₹249 | ₹199 | ₹50 |
| `A04` | Complete Career Profile Roast & Fix | Resume & Profile | Slot-Free Async · 48h SLA | ₹299 | ₹239 | ₹60 |
| `V01` | 7-Day Fix Verification Follow-up | Resume & Profile | Async Follow-up · 15m | ₹149 | ₹119 | ₹30 |

### 6.3 Membership Tiers, Custom Bundles & Referrals
- **Membership Plans (`src/components/student/types.ts`):**
  - **Free (`₹0`)**: Pay-per-service + full 8D readiness tracking.
  - **Pro (`₹199/mo` or `₹1,788/yr` = `₹149/mo`)**: **5% discount** across eligible 1:1 services (100% funded by DreamX).
  - **Elite (`₹399/mo` or `₹4,188/yr` = `₹349/mo`)**: **10% discount** + priority Smart Match Wave 1 routing.
- **Custom 3-Service Bundle:** Select 3 distinct services -> **5% bundle discount** (non-stacking with promo codes/membership; checkout automatically applies single best discount).
- **Promo Coupons & Referral Wallet (`src/config/referrals.ts`):**
  - Minimum order floor `₹499` (`minOrderPaise = 49900`) protects unit economics on `A01–A04` & `V01`.
  - Weighted Scratch Rewards (`₹10` 25%, `₹15` 35%, `₹25` 30%, `₹50` 8%, `₹100` 2%), Comeback Credit (`₹40` single non-stacking for 14d inactive users), Mentor direct referral bonus (`+5%` -> 85% total / `2.5%` cross-mentor finder).

### 6.4 Authentication & Multi-Step Onboarding
- **Student Onboarding (`/dashboard/onboarding` — 8 Steps):**
  1. Personal Info -> 2. Education -> 3. Career Stage (`Student`, `Fresh graduate`, `Early-career professional`, `Career switcher`) -> 4. Career Goals -> 5. Target Career & Domain -> 6. Skills & Interests -> 7. Optional Career Evidence (`Resume PDF`, `LinkedIn`, `GitHub/Portfolio`) -> 8. Review & Submit (`AnimatePresence` step transitions).
- **Mentor Accreditation (`/mentor/onboarding` — 10 Steps):**
  1. Introduction -> 2. Work Experience (`>= 5 YoE` / alumni rules) -> 3. Education -> 4. Expertise -> 5. Service Selection (`S01–S10`) -> 6. 3-Check Verification Uploads & Corporate Work Email OTP -> 7. **AI Service Qualification (`/mentor/interview/[serviceCode]`, weighted `40% Challenger / 35% Coaching / 25% Alignment`, `>= 85` auto-approve, `70–84` human review)** -> 8. Weekly IST Availability (`Same-Day` enabled immediately upon approval) -> 9. Public Profile Preview -> 10. Submit (`confetti` celebration).

---

## 7. Student Portal Screen Specifications (`/dashboard` & `?tab=...`)

| Tab / Route | Primary Component(s) | Core UX & Feature Requirements |
| :--- | :--- | :--- |
| **Overview** | `StudentOverviewView` | Welcome card, current 8D score, **Deterministic Next Step** with clear recommendation reason, Next Confirmed Session (`T-10m` Meet unlock / Pre-Brief status), latest deliverables, and Career Journey quick action. |
| **Discover** | `StudentDiscoverView` | Goal input + 3-stage AI Smart Match processor + Verified Mentor cards (**showing rating from Review #1**, Ex-company badges, verified SKU chips, and same-day IST availability badges). |
| **Services** | `StudentServicesView` | Core `S01–S10`, Custom 3-Service Bundle Builder, and **Async Roast & Fix (`A01–A04`, ₹199–₹299)** cards. Direct or slot-free checkout via `StudentBookingModal`. |
| **My Bookings** | `StudentBookingsView`, `PrepBriefModal`, `BookingResolutionStepper`, `BookingChatDrawer` | **Direct & Smart Match Bookings** (instant same-day IST windows supported), **Anonymous Mock Mode (`Candidate #XXX`) toggle** with camera/Meet disclosure & PII-redacted resume preview, **Zero-Waste Pre-Session Brief** (required for `T-10m` Meet unlock + exception flow), **1h+ Reschedule / Cancel Impact Modal + Refund Status Stepper**, and **AI-Assisted Booking Chat Drawer**. |
| **Career Readiness** | `StudentReadinessView` | Overall `0–100` score + 8 Dimensions (`0.0–5.0` scale), assessment dates, N/A proportional weight redistribution (`Portfolio Artifacts`), and strict rule: scores update ONLY from verified diagnostic evidence. |
| **Career Journey** | `StudentJourneyView` | Accepted mentor roadmap stages (`proposed` -> `accepted` -> `completed`), **AI Improvement Plan micro-steps**, curated practice prompts, and resource links (`POST /api/ai/improvement-plan`). |
| **Reports** | `StudentReportsView`, `FixVerificationPanel` | Pending (`48h` SLA timer) & Delivered reports showing **Calibration Verdict (`Strong Hire` / `Lean Hire` / `Not Ready Yet`)**, **Top-3 Evidence-Backed Weaknesses + Practical Steps**, **Blind Two-Way Mentor Rating Modal**, **Async Roast & Fix (`A01–A04`) teardown + optional `<= 5m` video link playback**, and **`Verify Fixes (₹149)` (`V01`) 7-day CTA & side-by-side comparison card**. |
| **Membership** | `StudentMembershipView` | Free / Pro / Elite comparison, annual savings toggle, Razorpay subscription checkout, and cancellation state. |
| **Refer & Earn** | `StudentReferralsView`, `SpotifyPosterStudio`, `BadgeProgressGrid` | Shareable referral code, Scratch Card reveal (`₹10–₹100`), Comeback Credits, Milestone Badges, and downloadable Referral Poster. |
| **Profile & Settings** | `StudentSettingsView`, `PasswordChangeCard` | Edit career goals/resume/LinkedIn/GitHub, notification toggles, **Old Password -> New Password** secure update, and link to DPDP Privacy Centre. |
| **Privacy & Data Control** | `StudentPrivacyView` | **DPDP Act 2023 Control Centre (`?tab=privacy`):** Manage uploaded documents (`student_documents`), per-booking **Grant / Revoke Mentor Access** toggles (`document_access_grants`), View Document Access Audit History (`document_access_logs`), retention expiry dates & dispute/legal hold badges, AI Improvement Context consent toggle, and PII-redacted resume scanner trigger. |

---

## 8. Mentor Operating System Screen Specifications (`/mentor` — 14 Tabs)

Every tab shares the **exact locked 14-item vertical navigation bar + 64px top bar** (`src/app/mentor/page.tsx`). Each view under `src/components/mentor/views/` owns a crisp, non-overlapping responsibility:

1. **Overview (`OverviewView.tsx`):**
   - Hero strip (`80% Mentor / 20% Platform Split` + verification status + quick CTAs).
   - 4 `tabular-nums` KPI cards: **Net Settled Earnings (`80%`)**, **Smart Match & Async Queue**, **48h Report SLA Rate**, and **Public Rating & Fairness Composite (`Review #1 Visible`)**.
   - Urgent **T-10m Meet Ready** callout banner (Anonymous Mode badge if masked + Pre-Brief status), Today's IST Agenda + Async Roast (`A01`) & Fix Verify (`V01`) quick actions, Accreditation progress, and Tier progression summary.
2. **Verification (`VerificationView.tsx`):**
   - **3-Check Verification** (`Identity KYC`, `Work Domain / Alumni`, `LinkedIn Pedigree`), Document Vault uploader (`10MB PDF/JPG/PNG`), Approved Service requests, Standing status & appeals.
3. **My Services (`ServicesView.tsx`):**
   - Activate/pause qualified services (`S01–S10`, `A01–A04`), see live AI Qualification scores (`Passed / Qualified`), inspect **Gross ₹ vs Mentor 80% Net ₹**, view `V01` 7-Day Fix auto-routing rules, and manage Direct Booking vs Smart Match switches.
4. **Availability (`AvailabilityView.tsx`):**
   - **Instant Same-Day Booking ON/OFF switch** ("Uber-style immediate live scheduling post-verification"), Mon–Sun weekly IST slot builder, Smart Match Waves `1 & 2` switch, and Date-Specific Exceptions (`Blocked / Override`).
5. **Smart Match (`DispatchView.tsx` + `AsyncRoastQueuePanel.tsx`):**
   - Segmented tabs (`Live Smart Match Offers` | `Async Roast Queue A01–A04` | `7-Day Fix Verify V01` | `Resolved History`).
   - Offer cards show Wave `1/2` countdown, `Same-Day Eligible` badge, **Anonymous Mode shield (`Candidate #XXX`, PII-redacted PDF, video links disabled)**, `Gross -> 80% Net ₹` strip, AI Match explanation, and **selectable Candidate Preferred IST Windows** radio picker + `Confirm & Claim Selected Slot` atomic lock.
6. **Bookings (`BookingsView.tsx` + `CandidateArtifactsBar.tsx` + `BookingResolutionStepper.tsx`):**
   - Filterable booking queue (`All | Upcoming | Completed | Cancelled / Rescheduled`).
   - Master-detail inspector with **Candidate Artifacts Bar** (Resume PDF, LinkedIn, GitHub — visible immediately once booking confirms; identity-masked in Anonymous Mode), Pre-Session Brief target role & top 2 questions, **Reschedule (`>= 1h`) & Refund Resolution Stepper**, and Mentor Cancel dialog with reliability impact warning.
7. **Live Console (`SessionConsoleView.tsx` + `BookingChatDrawer.tsx`):**
   - Active Session Telemetry (`Meet Link`, `Mark Present` / `Flag No-Show`, Pre-Brief verification, `48h` report SLA warning).
   - Candidate Artifacts & Timestamped Observation Scratchpad (`Push Notes to Report Builder`).
   - Embedded **Booking Chat & AI Reply Co-Pilot** (`Insert Draft` + transparent PII/AI monitoring banner).
8. **Reports (`ReportsView.tsx` + `AsyncRoastQueuePanel.tsx` + `FixVerificationQueuePanel.tsx`):**
   - Sub-tabs for **Live Session Reports**, **Async Roast & Fix Editor (`A01–A04`)** (compulsory written teardown + optional `<= 5m` external video link), **7-Day Fix Verification (`V01 • ₹149`)** (24h original-mentor priority claim + side-by-side `Fixed` / `Needs More Work` checklist), and Delivered History.
   - Structured Builder: **Calibration Verdict (`Strong Hire` / `Lean Hire` / `Not Ready Yet`)** protected by Blind Release, **Top-3 Evidence-Backed Weaknesses + Practical Steps**, and the **Optional Ego-Safe AI Report Quality Co-Pilot** (`Run AI Quality Co-Pilot`, 9-criteria clarity tips, one-click **`Keep My Wording`** override — **never blocks submission**).
9. **Earnings & Escrow (`EarningsView.tsx`):**
   - `80/20` Commercial Split KPIs (`Net Credited 80%`, `In 48h Escrow Hold`, `Platform 20% + DreamX-Absorbed Subsidies`).
   - Ledger table covering Live (`S01–S10`), Async (`A01–A04`), Fix Verify (`V01`), Settlement status (`In 48h Escrow Hold`, `Provider Webhook Verified`, `Paid Out`, `Refunded`), Referral commission rows, and GST/TDS CSV Export.
10. **Performance (`PerformanceView.tsx` + `FairnessScorecardPanel.tsx`):**
    - **Public Rating Visible From Review #1 (`minReviewsBeforeShowingRating = 1`)**, `48h` Report SLA %, No-Show/Cancel reliability, **8-Criteria Mentor Fairness Scorecard** (Report Completion, 48h SLA Compliance, Feedback Specificity, Verdict-Decoupled Satisfaction, Evidence Backing, Valid Complaints, Repeat Rate, Evaluation Consistency), **AI Qualification Scoreboard (`S01–S10`)**, and Anonymized Blind Student Reviews.
11. **Referrals & Badges (`ReferralsBadgesView.tsx`, `SpotifyPosterStudio.tsx`, `BadgeProgressGrid.tsx`):**
    - Verified mentor referral link (`+5%` direct / `+2.5%` cross-mentor commission), KPI tracker (`Clicks`, `Signups`, `Unlocked ₹`), **Unlockable Share Poster Studio**, XP & Badge Progress Grid.
12. **Advancement (`AdvancementView.tsx`):**
    - Level-2 eligibility checklist (`25+` sessions, `>= 4.5★`, `10+` reviews, `>= 95%` 48h SLA, `<= 5%` no-show, clean standing, `0` serious complaints) and **Custom Service & Custom Pricing Proposal (`₹299–₹9,999`)** workflow.
13. **Support Desk (`SupportView.tsx`):**
    - Categorized ticket submission (`Booking Issue`, `Payout / Escrow`, `Dispute`, `Technical`), priority selector, and live ticket status history.
14. **Settings (`SettingsView.tsx` + `PasswordChangeCard.tsx`):**
    - Display profile, public slug copy, verified employer/headline, Razorpay UPI payout ID, notification preferences toggles, and **Current (Old) Password -> New Password** update form.

---

## 9. Admin Control Center Screens (`src/app/admin/*` — Editorial Pink V3.0)

- **`/admin`:** Mission Control KPIs, 7-day INR velocity chart (`AdminVelocityChart`), live platform event stream, quick moderation shortcuts.
- **`/admin/verification`:** Independent checks for Identity, Work Domain/Alumni, AI Qualification audit, and service approvals with mandatory audit rationale.
- **`/admin/students`:** Candidate cohort filters (`Student`, `Fresh graduate`, `Early career`, `Career switcher`), 8D readiness inspection, DPDP consent visibility.
- **`/admin/bookings`:** Filterable queues across `Direct`, `Smart Match Waves` (`Wave 1 -> Wave 2` 30m escalation), `Async Roast & V01 Fix Verify`, and `Anonymous Mode` compliance.
- **`/admin/services` & `/admin/coupons`:** Service SKU price & split governance (`S01–S10`, `A01–A04`, `V01`), Membership config, Promo Coupon CRUD (`minOrder >= ₹499`, single-best non-stacking).
- **`/admin/disputes`:** Razorpay `80/20` settlement reconciliation, refund arbitration, and **Audited Anonymous Mode Unmasking** (`POST /api/admin/disputes/unmask` writing to `admin_unmask_audit_logs`).
- **`/admin/trust-ai`:** **AI Trust Monitor & Performance Analyst (`POST /api/ai/mentor-analyst`, `/api/ai/comm-monitor`)** — surfaces response-delay alerts, unanswered question flags, unsupported-report warnings, and off-platform solicitation alerts; **every enforcement action requires explicit human admin confirmation**.
- **`/admin/launch-gates`, `/admin/advancement`, `/admin/audit`, `/admin/pilot`:** API webhook telemetry (`AdminTelemetryWave`), launch blocker switches, Level-2 custom pricing approvals, read-only SHA-256 audit logs (`3-yr` audit / `8-yr` statutory payment retention), and P14 cohort scorecard.

---

## 10. Backend Boundaries, Security, Media Adapters & QA

### 10.1 API & Media Adapter Rules (`src/app/api/**`)
- All mutations run via validated Route Handlers (`/api/create-order`, `/api/verify-payment`, `/api/checkout/claim`, `/api/smart-match/*`, `/api/bookings/[id]/prep-brief*`, `/api/bookings/[id]/messages`, `/api/bookings/reschedule`, `/api/cancellation/*`, `/api/reports/submit`, `/api/async-reviews/*`, `/api/fix-verification/*`, `/api/student/privacy-centre`, `/api/ai/*`, `/api/auth/change-password`, `/api/referrals/*`).
- **Async Video Adapter (`src/lib/media/async-video-provider.ts`):**
  - MVP `mode = 'external_link'` validates `<= 5 min` **Loom, Google Drive, or Unlisted YouTube** links cleanly at ₹0 egress cost, cleanly abstracted for future `cloudflare_r2` presigned upload swap without DB schema rewrites.
  - **Privacy Lock:** External video links are **strictly blocked in Anonymous Mock Mode** (`is_anonymous_mode = true`) so external account metadata cannot leak candidate identity.
- **Private Storage & PII Scrubbing:** All verification docs, resumes, and signed report PDFs reside in private Supabase buckets served only via short-lived (`300s`) authorized signed URLs (`/api/student/resume`, `/api/mentor/sessions/resume`). PII scans (`/api/ai/privacy-scan`) warn before sharing in prep briefs or chat drafts and strip identifying headers on redacted resumes.

### 10.2 Responsive, Accessibility & Build Verification Checklist
- **Viewports:** Verified cleanly at Mobile (`375px`, bottom nav / slide-out drawer, `>= 44px` tactile tap targets), Tablet (`768px`), and Desktop (`1280px–1482px`, persistent 240px sidebar + 64px top bar) with zero horizontal overflow.
- **Accessibility:** Keyboard `⌘K` navigation, visible `#5145CD` / `#EC4899` focus rings, WCAG AA contrast (`>= 4.5:1`), `prefers-reduced-motion` bypass on all Framer Motion & `CursorEffects` layers.
- **Verification Gate Before Deploy:** `npx tsc --noEmit`, `npm run lint` (`0` errors), and `npm run build` must succeed cleanly after any UI change.
