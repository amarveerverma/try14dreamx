# DreamX Admin Control Center — UI/UX & Engineering Design Specification (`design.md`)

**Product:** DreamX — Outcome-Accountable Career Success Marketplace (India-First)
**Authoritative Product Baseline:** `DreamX_PRD_V3.0.md` (Version 3.0, 6 November 2026)
**Operating Currency & Timezone:** INR (`₹`, stored internally as integer paise) / `Asia/Kolkata` (`IST`)
**Visual Theme:** Editorial Pink & White SaaS (`Rose-Pink #EC4899` + `Pure White #FFFFFF` + `Soft Blush #FFF7FA` + `Berry-Violet #A855F7` + `Deep Plum Ink #1E1B2E`)
**Target Coding Agent:** Google Antigravity IDE (Next.js 15 App Router + TypeScript + Tailwind CSS + Framer Motion + Supabase SSR/RLS)

---

## 1. Design Philosophy & Engineering Guardrails

The DreamX Admin Control Center is a high-trust, permissioned operations console that gives founders and internal operators full visibility and control over mentors, students, bookings, Smart Match waves, services/pricing, payments/disputes, backend integrations, feature flags, and immutable audit trails.

### Core Principles
1. **Editorial Pink & White Clarity:** Pure white cards on a subtle blush dot-grid canvas (`#FFF7FA`), anchored by deep plum-slate typography (`#1E1B2E`) for WCAG AA contrast (`>= 4.5:1`) and vibrant rose-pink (`#EC4899`) reserved for primary actions, active states, and live telemetry.
2. **Tactile Responsiveness (SupoClip-Inspired Motion):** Every surface responds to pointer and touch input—screen-wide spring-interpolated rose-pink cursor aura, interactive halo ring, subtle spark trails on sweeps, card-level radial spotlights (`--mx`, `--my`), and crisp `scale(0.97)` press compression.
3. **Server-Authoritative & Audited by Default:** Every mutation (mentor approval, service price edit, refund initiation, feature-flag toggle) must run through authenticated Next.js Server Actions / Route Handlers, enforce role-based access control (RBAC) server-side, require a reason code for sensitive actions, and append an immutable record to `audit_logs`.
4. **Strict PRD V3.0 Launch Gates:** Never bypass payment/settlement validation blockers (`V-01`, `V-02`, `V-03`) or enable Phase 2 AI Co-Pilot / Credit Wallet features in production without explicit founder approval.

---

## 2. Visual Design System & Tokens

### 2.1 Color Palette

| Token | Hex / Value | Usage |
|---|---|---|
| `--rose-50` | `#FFF1F7` | Active nav pill fill, subtle rose wash |
| `--rose-100` | `#FCE7F3` | Badge backgrounds, selection highlight, chart tracks |
| `--rose-200` | `#FBCFE8` | Emphasized rose borders, divider accents |
| `--rose-400` | `#F472B6` | Accent highlights, toast sparkles |
| `--rose-500` | `#EC4899` | Primary CTA, active indicators, primary chart stroke |
| `--rose-600` | `#DB2777` | Primary hover, active nav text, monetary callouts |
| `--rose-700` | `#BE185D` | Pressed state, high-contrast pink badge text |
| `--berry-50` | `#FAF5FF` | Secondary AI/Smart Match tint |
| `--berry-100` | `#F3E8FF` | Elite plan badge fill, dual-approval badge fill |
| `--berry-500` | `#A855F7` | Gradient endpoint, secondary chart series, Wave 2 CTA |
| `--berry-600` | `#9333EA` | Berry hover and reason-code mono text |
| `--plum-ink` | `#1E1B2E` | Primary headings, primary body text, dark telemetry cards |
| `--plum-secondary` | `#5B536E` | Descriptions, table cells, inactive nav labels |
| `--plum-tertiary` | `#9488A6` | Timestamps, IDs, captions, overlines |
| `--blush-bg` | `#FFF7FA` | Main workspace background canvas |
| `--surface-white` | `#FFFFFF` | Cards, sidebar, topbar, modals, slide-over drawers |
| `--rose-border` | `#F5DCE8` | Default card and input borders |
| `--emerald-600` | `#059669` | Approved, Operational, Completed, Delivered SLA |
| `--amber-600` | `#D97706` | Pending, Wave 1/2, Degraded, Overdue SLA warnings |
| `--red-600` | `#DC2626` | Suspended, Open Disputes, Launch Blockers |

### 2.2 Typography (`next/font/google`)

| Role | Font Family | Weights | Usage |
|---|---|---|---|
| `--font-sans` | `Inter` | `400, 500, 600, 700, 800` | UI headings, navigation, labels, prose |
| `--font-mono` | `JetBrains Mono` | `400, 500, 600` | INR/paise amounts, IDs (`S01`, `M-101`, `BK-901`), IST timestamps, latency (`28ms`), `⌘K` kbd badges |

### 2.3 Surfaces, Radii, Shadows & Background Grid

- **Canvas Dot Grid (`.bg-rose-grid`):**
  ```css
  background-image: radial-gradient(rgba(236, 72, 153, 0.10) 1px, transparent 1px);
  background-size: 22px 22px;
  ```
- **Border Radii:** Cards `16px` (`rounded-2xl`), Buttons/Inputs `12px` (`rounded-xl`), Badges/Tags `6px` (`rounded-md`) or `9999px` (`rounded-full`).
- **Shadows:**
  - `pink-sm`: `0 1px 3px rgba(30, 27, 46, 0.05), 0 1px 2px rgba(236, 72, 153, 0.05)`
  - `pink-md`: `0 8px 20px -6px rgba(236, 72, 153, 0.14), 0 2px 6px -2px rgba(30, 27, 46, 0.05)`
  - `pink-lg`: `0 18px 36px -12px rgba(219, 39, 119, 0.18), 0 4px 12px -4px rgba(30, 27, 46, 0.06)`
  - `pink-glow`: `0 0 0 1px rgba(236, 72, 153, 0.22), 0 10px 28px -8px rgba(236, 72, 153, 0.30)`

---

## 3. Motion System & Screen-Wide Pink Cursor Effect

Wrap `/admin/layout.tsx` in `<MotionConfig reducedMotion="user">` and mount `<AdminCursorEffects />` once at the admin shell root.

### 3.1 Full-Screen Pink Cursor Hover Effect (`components/admin/AdminCursorEffects.tsx`)
Render four fixed, `pointer-events-none` viewport layers (zero layout interference):

1. **Ambient Rose Aura (`#cursorAura`, `z-30`):**
   - `480px × 480px` circular gradient: `radial-gradient(circle, rgba(236, 72, 153, 0.13) 0%, rgba(168, 85, 247, 0.07) 38%, rgba(236, 72, 153, 0) 70%)`.
   - Follows pointer via `requestAnimationFrame` spring lerp (`factor: 0.11`) using `translate3d`.
2. **Interactive Halo Ring (`#cursorHalo`, `z-70`):**
   - Default: `32px × 32px`, `border: 1.5px solid rgba(236, 72, 153, 0.58)`, `background: rgba(236, 72, 153, 0.06)`, lerp `0.22`.
   - Hover (`.is-hovering` over `a, button, input, select, label, .motion-card, .tactile`): expands to `48px × 48px`, `border-color: rgba(168, 85, 247, 0.82)`, `background: rgba(236, 72, 153, 0.12)` with spring easing `cubic-bezier(0.34, 1.56, 0.64, 1)`.
   - Pressed (`.is-pressed` on `pointerdown`): contracts to `24px × 24px`, `border-color: rgba(219, 39, 119, 0.95)`, `background: rgba(236, 72, 153, 0.22)`.
3. **Glowing Micro-Dot (`#cursorDot`, `z-71`):**
   - `7px × 7px` exact pointer lock, `background: linear-gradient(135deg, #EC4899, #A855F7)`, `box-shadow: 0 0 10px rgba(236, 72, 153, 0.65)`.
4. **Canvas Spark Trail & Tap Ripple (`#cursorCanvas`, `z-69`):**
   - Spawns subtle fading micro-sparks (alternating `236, 72, 153` Rose-Pink 65% and `168, 85, 247` Berry-Violet 35%) when cursor travels `> 26px`.
   - On `pointerdown` (desktop click or mobile tap), spawns an expanding rose ripple ring (`r: 8 → 44px`) plus an 8-particle spark burst.
- **Accessibility & Touch Guard:** Hide `#cursorAura`, `#cursorHalo`, and `#cursorDot` under `@media (hover: none), (pointer: coarse)` (keep subtle tap ripple only). Disable all cursor animations when `prefers-reduced-motion: reduce` is active.

### 3.2 Card Spotlight, Tactile Press & Micro-Interactions
- **`.motion-card`:** Tracks `--mx` and `--my` on `pointermove` to render a `360px` radial rose-berry spotlight (`rgba(236, 72, 153, 0.095)`). Hover lifts `translateY(-2px)` (`200ms cubic-bezier(0.16, 1, 0.3, 1)`) and strengthens border to `rgba(236, 72, 153, 0.38)`.
- **`.tactile`:** Compresses `scale(0.97)` on `:active` (`110ms`), `touch-action: manipulation`, minimum `44px` hit height on mobile.
- **View Transitions:** Subtle entrance `opacity: 0 → 1, y: 10 → 0` (`280ms cubic-bezier(0.16, 1, 0.3, 1)`).
- **Celebration Moments:** Trigger `canvas-confetti` (`colors: ['#EC4899', '#A855F7', '#F472B6', '#10B981']`) when approving a verified mentor or publishing a new career service.

---

## 4. Application Shell & Global Controls

### 4.1 Left Sidebar (`w-64`, collapsible mobile drawer on `< lg`)
- **Brand Header (`h-16`):** Gradient `DX` badge (`from-rosebrand-500 to-berry-500`), title `DreamX Admin`, subtitle `PRD V3.0 · IST · ₹ INR`.
- **Navigation Groups & Live Queue Badges:**
  - **Operations:** `Mission Control`, `Mentors & Trust` (pink pending-count pill), `Students & Readiness`, `Bookings & Match` (amber alert-count pill).
  - **Commerce & CMS:** `Services, Plans & Bundles`, `Payments & Disputes` (rose open-disputes pill).
  - **System & Backend:** `APIs, Flags & Gates`, `Audit Logs` (neutral total-count pill).
- **Footer Status Card:** Pulsing rose live dot + `Pilot Mode Active (V3.0)` reminder that Phase 2 AI and Paid Settlement gates are controlled in Backend.

### 4.2 Sticky Glassmorphic Topbar (`h-16`, `bg-white/85 backdrop-blur-xl`)
- **Left:** Mobile menu trigger + dynamic active module title and 1-line PRD subtitle.
- **Right:**
  - **`⌘K` Command Palette Trigger:** Opens searchable modal (`Cmd/Ctrl + K`, `Esc` to close) to jump to any of the 8 admin modules or run quick actions (`+ Add New Career Service`).
  - **Active Role Indicator / Switcher (Dev/Staging Preview):** Shows authenticated admin role (`Super Admin`, `Operations Admin`, `Verification Reviewer`, `Finance Admin`); in production, role is strictly read from verified server session (`auth.users` / `admin_roles`), never client-editable.
  - **Primary Gradient CTA:** `+ New Service` (`from-rosebrand-500 to-berry-500` with `shadow-pink-glow`).

### 4.3 Slide-Over Inspector Drawer & Toast
- Right-anchored `max-w-lg` drawer (`bg-white border-l border-rosebrand-200`) used for editing mentor service approvals, student readiness/privacy status, and service CMS fields without losing table context.
- Bottom-right dark-plum (`#1E1B2E`) toast notification confirming every persisted action.

---

## 5. Module-by-Module Functional Specifications (PRD V3.0)

### Module 1: Mission Control (`/admin`)
- **4 KPI Motion Cards:**
  1. **Pilot Gross GMV (INR):** Formatted in Indian numbering (`₹1,52,395`), backed by integer paise ledger, weekly delta.
  2. **Verified Mentors:** Approved count vs total applicants + pending 3-check count.
  3. **Active Students:** Total enrolled + average 8-dimension readiness score.
  4. **Action Queues:** Combined open disputes, pending verifications, and overdue 48h report SLAs.
- **7-Day Marketplace Velocity Chart:** Dual-line chart (`#EC4899` solid filled area for GMV ₹; `#A855F7` dashed line for completed sessions) inside a fixed-height container (`h-64`) with `48h SLA %` pill.
- **Live Platform Movements Feed:** Pulsing rose indicator streaming real-time bookings, mentor uploads, webhook verifications, and SLA escalations, plus quick-jump buttons (`Review Mentors`, `Resolve Disputes`).

### Module 2: Mentors & 3-Check Trust Verification (`/admin/mentors`, PRD §9)
- **Filter Bar:** Status tabs (`All`, `Pending`, `Approved`, `Suspended`) + live search by name, company, or domain (`Software Engineering`, `Data Science / AI`, `Product Management`).
- **3 Separate Trust Checks per Mentor Card (PRD §9.1):**
  1. **Identity Verification** (independent toggle/review state; work-email OTP alone never satisfies identity).
  2. **Professional / Experience Verification** (work history & credentials check).
  3. **Service-Specific Approval** (individual checkboxes for `S01`–`S10` inside the Slide-Over Drawer; approving one service never auto-approves others).
- **Guardrail:** Clicking `Approve` is blocked unless both Identity and Experience checks are verified; every status change or suspension requires a reason code and writes to `audit_logs`.

### Module 3: Students & 8-Dimension Career Readiness (`/admin/students`, PRD §8 & §18.3)
- **Data Table:** Columns for Student (Name, ID, College/Background, Booking count), Segment (`Student`, `Fresh graduate`, `Early career`, `Career switcher`), Membership Tier (`Free`, `Pro`, `Elite`), 8-Dimension Readiness (`0–100` score + gradient bar + coverage e.g. `7/8 dims`), Account/Privacy Status (`Active`, `Deletion Requested`, `Soft-Deleted 30d Purge Queue`), and `Inspect / Edit` button.
- **Slide-Over Editor:** Allows attributable admin updates to segment, membership override (with reason), readiness reassessment (preserving historical snapshots—never overwriting history), and DPDP-aligned soft-delete / 30-day purge workflow.

### Module 4: Bookings, Smart Match Waves & 48h Report SLA (`/admin/bookings`, PRD §10–11)
- **Top Policy Strip:** Displays active PRD V3.0 invariants: `Wave 2 at 30 min`, `2h Fallback = Student Choice (Open Slot or 100% Refund, zero auto-reschedule)`, `Report SLA = 48 hours`.
- **Booking Queue Cards:** Displays Booking ID, Mode (`Direct` vs `Smart Match`), Status badge, Service, Student, Mentor, IST Slot, and INR amount.
- **Operational Actions:**
  - `Dispatch Wave 2` (when Wave 1 hits 30 minutes without acceptance).
  - `Send Fallback Choice` (at 2-hour timeout—presents open-slot alternative or full refund choice to student).
  - `Nudge Mentor SLA` (escalates overdue `> 48h` post-session reports).
  - `Mark Completed` (with ops verification reason code).

### Module 5: Services, Plans & Bundles CMS (`/admin/services`, PRD §6 & §7)
- **Membership & Bundle Strip (4 Cards):**
  - `Free`: `₹0/mo`, `0%` service discount.
  - `Pro`: `₹199/mo` (`₹1,788/yr` upfront), `5%` service discount.
  - `Elite`: `₹399/mo` (`₹4,188/yr` upfront), `10%` service discount.
  - `Custom Bundle`: Any `3` eligible services = `5%` off; **No-Stacking Rule enforced** (applies single best eligible discount; live Active/Paused toggle).
- **Official V3.0 10-Service Catalogue Table (`S01`–`S10`):**

| ID | Service Name | Duration | V3.0 List Price (INR) | Integer Paise | Default SLA |
|---|---|---|---|---|---|
| `S01` | Resume Review | 45 min | ₹599 | `59900` | 48h |
| `S02` | ATS Resume Optimization | 45 min | ₹799 | `79900` | 48h |
| `S03` | LinkedIn Profile Review | 30 min | ₹499 | `49900` | 48h |
| `S04` | Portfolio Review | 45 min | ₹599 | `59900` | 48h |
| `S05` | Behavioral Mock Interview | 60 min | ₹799 | `79900` | 48h |
| `S06` | Technical Mock Interview | 60 min | ₹999 | `99900` | 48h |
| `S07` | Career Consultation | 30 min | ₹499 | `49900` | 48h |
| `S08` | Salary Negotiation | 30 min | ₹699 | `69900` | 48h |
| `S09` | Career Roadmap Session | 60 min | ₹799 | `79900` | 48h |
| `S10` | Coding Interview Preparation | 60 min | ₹999 | `99900` | 48h |

- **Live CMS Controls:** Slide-over editor to modify service name, INR price (converted server-side to paise), duration, Direct Booking toggle, Smart Match toggle, Published visibility, plus `+ Add Service` creation drawer.

### Module 6: Payments, Refunds & Disputes (`/admin/payments`, PRD §12–13)
- **Launch Blocker Banner:** Explicitly surfaces PRD §13.2 (`V-01/V-02/V-03`) warning that provider marketplace settlement approval is required before live paid payouts.
- **Dispute & Refund Queue:**
  - Shows Dispute ID, Booking ID, Student, Mentor, Paid Amount (INR + paise), Issue Type, Dual-Approval Policy badge (for high-value refunds), and applicable V3.0 rule:
    - Cancellation `>= 1 hour` before session → **100% Full Refund**.
    - Substantiated post-session issue submitted within `48 hours` → **80% Refund**.
  - Actions: `Approve 80% Refund`, `Approve 100% Refund`, `Deny w/ Reason`.
  - Tracks `Refund Initiated` and `Refund Completed` as distinct states (never claims instant refunds unless confirmed by provider).

### Module 7: Backend APIs, Webhooks, Feature Flags & Launch Gates (`/admin/backend`, PRD §17, §24, §25)
- **Dark Plum Telemetry Card (`#1E1B2E`):** Real-time `<canvas>` dual-layer Rose/Berry signal waveform with `Pause / Resume` and `Simulate Webhook` (tests signature + idempotency lock).
- **6-Card Integration Health Matrix:**
  - `Supabase PostgreSQL & RLS`, `Supabase Auth SSR`, `Payment Provider Adapter`, `Resend Transactional Email`, `Google Calendar & Meet API`, `Background Jobs & SLA Cron` — each displaying status badge (`Operational`, `Validation Gate`, `Degraded`), p95 latency, and a working `Test Ping` button.
- **Platform Feature Flags & Launch Gates:**
  - `paid_checkout` (`LAUNCH BLOCKER V-01`, default `Disabled`)
  - `smart_match_wave2` (`MVP Core`, default `Enabled`)
  - `custom_bundle_5pct` (`MVP Commerce`, default `Enabled`)
  - `phase2_ai_copilot` (`DEFERRED PHASE 2`, default `Disabled` — keeps ₹1 = 10 credits wallet locked in Phase 1)
  - `maintenance_mode` (`Emergency`, default `Disabled`)

### Module 8: Immutable Audit Logs (`/admin/audit`, PRD §15.2 & §18.3)
- **Read-Only Table:** Columns for `Timestamp (IST)`, `Actor Role`, `Action & Entity ID`, `Detail / Diff`, and `Reason Code`.
- **Controls:** Real-time search across actor, action, entity, and detail + one-click `Export CSV` download.
- **Retention Rule:** Audit logs retained for 3 years; payment records retained for 8 years; zero raw secrets, identity documents, or resume contents in logs.

---

## 6. Server-Enforced RBAC Matrix (PRD §4.1 & §15.2)

| Admin Role | Mentors & Trust | Students & Privacy | Bookings & SLA | Services & Pricing | Payments & Disputes | Backend & Flags | Audit Logs |
|---|---|---|---|---|---|---|---|
| **Super Admin** | Full | Full | Full | Full | Full (Dual-Approve) | Full | Read + Export |
| **Operations Admin** | Read + Suspend | Read + Support | Full | Read | Read + Escalate | Health Ping Only | Read (Own/Ops) |
| **Verification Reviewer** | Full (3 Checks + Services) | Read (Scoped) | Read | Read | None | None | Read (Trust) |
| **Finance Admin** | Read | Read (Billing) | Read | Read | Full (Dual-Approve) | Payment Adapter Only | Read + Export |

---

## 7. Recommended Next.js 15 Folder Structure for Antigravity

```text
app/
  admin/
    layout.tsx                  # MotionConfig + AdminShell + AdminCursorEffects + Server RBAC guard
    page.tsx                    # Mission Control (Overview KPIs, Velocity Chart, Live Feed)
    mentors/page.tsx            # 3-Check Verification Queue & Service Approval Drawer
    students/page.tsx           # 8-Dim Career Readiness & Privacy Deletion Queue
    bookings/page.tsx           # Direct/Smart Match Waves & 48h Report SLA Queue
    services/page.tsx           # S01–S10 Catalogue CMS, Plans & 3-Service Bundle Config
    payments/page.tsx           # Paise Ledger, 80%/100% Refund Rules & Disputes
    backend/page.tsx            # API Telemetry Wave, Integration Pings & Feature Flags
    audit/page.tsx              # Immutable Audit Logs & CSV Export
components/
  admin/
    AdminShell.tsx              # Sidebar, Glassmorphic Topbar, CommandPalette (⌘K), Toast
    AdminCursorEffects.tsx      # Screen-wide Rose-Pink Aura, Halo, Dot & Canvas Sparks
    MotionCard.tsx              # Pointer-tracking radial spotlight + hover lift
    InspectorDrawer.tsx         # Reusable slide-over editor drawer
    VelocityChart.tsx           # Chart.js / Recharts dual-line INR & Sessions chart
    ApiPulseWave.tsx            # Dark Plum real-time canvas waveform
lib/
  admin/
    rbac.ts                     # Server-side role & permission assertions
    audit.ts                    # Immutable audit_logs writer with reason codes
    money.ts                    # Integer paise ↔ INR formatting & non-stacking discount math
```

---

## 8. Antigravity Implementation & Verification Checklist

1. **Zero Secret Leaks:** Keep `SUPABASE_SERVICE_ROLE_KEY`, Resend keys, and payment secrets strictly server-only; never expose in client bundles or logs.
2. **Database & RLS Integrity:** Enforce atomic slot locking, unique webhook `event_id` constraints, integer paise columns, and explicit PostgreSQL RLS policies denying cross-user or non-admin access.
3. **Interactive Verification:** Verify every button, filter, slide-over drawer, feature flag, `⌘K` palette, and CSV export works cleanly without console errors or `alert()`/`confirm()`.
4. **Build & Responsive Gate:** Run `npx tsc --noEmit` and `npm run build`, and verify zero horizontal overflow across `375px` (mobile), `768px` (tablet), and `1440px` (desktop), plus `prefers-reduced-motion` compliance.
