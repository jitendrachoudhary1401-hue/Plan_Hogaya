# Plan_Hogaya — Complete Product Flow, UI/UX Design System & Implementation Blueprint

**Tagline:** *"Book Your Journey. Connect Every Booking. Recover When Things Go Wrong."*  
**Version:** 2.0 Architecture & Experience Redesign  
**Scope:** Full-Stack Web Ecosystem (Next.js App Router + TypeScript + Tailwind CSS) backed by FastAPI Modular Monolith (SQLAlchemy 2 + Alembic + PostgreSQL/SQLite)

---

## 1. Current Project Audit (Stage 1 Findings)

### 1.1 Existing Frontend (`frontend/`)
- **Stack:** Next.js `^16.4.6`, React `^19.0.0`, TypeScript `^5.7.2`, Tailwind CSS `^3.4.17`, Vitest `^5.1.2`.
- **Existing Pages (`src/app/`):**
  - `/` (`page.tsx`): Minimal static Phase 1 landing page with 3 text cards and Login/Register CTAs.
  - `/login`, `/register`: Basic email/password auth forms (`b2c` vs `b2b_user`).
  - `/organizations`, `/organizations/[orgId]`: Organization creation and member role assignment (`org_admin`, `agency_agent`, `corporate_manager`, `finance_viewer`, `traveler`).
  - `/trips`, `/trips/[tripId]`: Basic trip creation form, trip list, and trip header card with a "Phase 1 Milestone Complete" placeholder banner.
- **Existing Shared Code:**
  - `src/components/Navbar.tsx`: Single static light-only header bar.
  - `src/context/AuthContext.tsx`: JWT persistence in `localStorage`, `/auth/me`, `/auth/login`, `/auth/register`.
  - `src/lib/api.ts`: Typed `fetch` wrapper attaching Bearer JWT and parsing `error.code` / `error.request_id`.
- **Identified Experience Gaps:**
  - No dark/light theme system or design tokens.
  - No unified multi-modal discovery & search (flights, trains, buses, cabs, hotels, activities).
  - No multi-stop trip planner or connected journey timeline / dependency graph.
  - No booking checkout, transparent pricing, or payment/refund ledger UI.
  - No disruption monitoring or interactive before-vs-after recovery command center.
  - No dedicated role-tailored dashboards for Traveler, Travel Agency, Corporate Manager, or Platform Admin.
  - Legacy `resolvetrip_*` folders contain static "ResolveTrip" HTML prototypes (light-only, generic SaaS aesthetic) that are superseded by Plan_Hogaya's product design.

### 1.2 Existing Backend (`backend/`)
- **Stack:** FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, PBKDF2-SHA256, Redis client, Celery config, Pytest.
- **Existing Modules (`backend/app/modules/`):**
  - `identity`: `User`, `Organization`, `Role`, `OrganizationMember`, `Traveler`, `TravelerDocument`.
    - Endpoints preserved: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/organizations`, `POST /api/v1/organizations`, `GET /api/v1/organizations/{org_id}`, `POST /api/v1/organizations/{org_id}/members`.
  - `trips`: `Trip`, `TripTraveler`.
    - Endpoints preserved: `POST /api/v1/trips`, `GET /api/v1/trips`, `GET /api/v1/trips/{trip_id}`.
  - `operations`: `AuditLog` (`record_audit_event`).
  - Core: `GET /api/v1/health`, `GET /api/v1/ready`, standardized error envelope (`{ error: { code, message, request_id, details } }`).
- **Identified Backend Gaps (Required for Genuine Functional End-to-End Flows):**
  - `trips` module needs `ItineraryItem`, `BookingDependency` (DAG with cycle validation + buffer calculations), `ItineraryRevision`, and `ItineraryRevisionItem` (baseline Revision #1 + immutable recovery snapshots).
  - `providers` module needs provider registry + sandbox/fixture adapters for Flight, Train, Bus, Cab, Hotel, Activity with explicit `provenance` (`SANDBOX`, `DEMO_ESTIMATE`, never misrepresented as `LIVE_PROVIDER`).
  - `bookings` module needs `Booking` + typed detail tables (`flight_details`, `train_details`, `cab_details`, `hotel_details`, `bus_details`, `activity_details`).
  - `finance` module needs `PolicyRule`, `PaymentIntent` (with idempotency key), `Payment`, `Refund` state machine (`ESTIMATED_REFUND` -> `REFUND_REQUESTED` -> `REFUND_COMPLETED`), `FinancialLedger` (append-only), and `Invoice`.
  - `recovery` module needs `Disruption`, `ImpactAssessment` (`DIRECT`, `DOWNSTREAM`, `AT_RISK`, `SAFE`, `NEEDS_VERIFICATION`, `RECOVERY_PENDING`, `MODIFIED`), `RecoveryPlan`, `RecoveryAction`, `RecoveryApproval`, and `RecoveryExecution` (provider-confirmed revision commit only after authorization).
  - `operations` & role portals need `Notification`, `SupportTicket`, plus `GET /api/v1/agency/overview`, `GET /api/v1/corporate/overview`, `GET /api/v1/admin/overview`, and `PATCH /api/v1/bookings/{id}/cancel` / policy evaluation endpoints.

---

## 2. Reimagined 6-Stage Product Flow

```
[STAGE 1: DISCOVER] --> [STAGE 2: PLAN] --> [STAGE 3: BOOK] --> [STAGE 4: CONNECT] --> [STAGE 5: MONITOR] --> [STAGE 6: RECOVER]
```

1. **STAGE 1 — DISCOVER (`/`, `/discover`, `/search`)**
   - Editorial landing experience communicating the unified ecosystem value, interactive connected-journey preview, and live-style disruption recovery showcase (explicitly badged `DEMO SIMULATION` / `SANDBOX` where applicable).
   - Multi-modal travel search bar (Flights, Trains, Buses, Hotels, Cabs, Activities + Multi-City mode), curated corridor inspiration (Delhi-Mumbai-Pune, Bengaluru-Hyderabad, Mumbai-Goa, Delhi-Jaipur), and clear B2C vs Agency vs Corporate entry paths.
2. **STAGE 2 — PLAN (`/trips`, `/trips/new`, `/trips/[tripId]/plan`)**
   - Multi-city, multi-day trip builder: select origin/stops/destination, dates, timezone, currency, traveler roster, and B2C or Organization scope.
   - Compose trip legs (transport, stays, meetings/activities) with automatic connection buffer analysis (`healthy`, `tight`, `infeasible`, `unknown`) and baseline `Revision #1` tracking.
3. **STAGE 3 — BOOK (`/search`, `/checkout`)**
   - Clean search results with mode-specific filters (departure window, non-stop/direct, refundable fare, price, carrier/operator, rating) and transparent provenance badge (`SANDBOX` / `DEMO_ESTIMATE`).
   - Detailed fare/policy inspection, itemized base fare + taxes + service fee breakdown, idempotent payment intent capture, booking confirmation with provider PNR/ref, and instant attachment into the master trip timeline.
4. **STAGE 4 — CONNECT (`/trips/[tripId]`)**
   - Signature **Connected Journey Timeline & Dependency Graph**: unified chronological view showing Delhi -> Mumbai -> Pune (Flight -> Airport Cab -> Hotel Check-in -> Business Meeting -> Mumbai-Pune Train) with explicit connection lines, transfer buffers, timezones, provider refs, expandable detail cards, dependency linking, and immutable revision history drawer (`Rev #1`, `Rev #2`, ...).
5. **STAGE 5 — MONITOR (`/dashboard`, `/trips/[tripId]`, `/alerts`)**
   - Real-time Journey Health Index (`HEALTHY`, `WATCH`, `AT RISK`, `DISRUPTED`), upcoming connection countdowns, booking confirmation verification badges, weather/carrier delay triggers, and audit-logged alert feed.
6. **STAGE 6 — RECOVER (`/trips/[tripId]/recovery`, `/recovery`)**
   - Signature **Disruption Recovery Command Center**:
     - Identifies directly affected segment and traverses dependency DAG to classify every downstream component (`DIRECT`, `DOWNSTREAM`, `AT_RISK`, `SAFE`, `NEEDS_VERIFICATION`).
     - Calculates remaining buffer margins and presents ranked recovery proposals explaining **why** each is recommended (time saved, net cost delta, estimated refund vs settled refund, modification count, convenience & reliability score).
     - Displays side-by-side **Original Itinerary vs Proposed Revised Itinerary** diff.
     - Enforces explicit human authorization (`Approve Proposal` / `Reject`) before executing via provider adapters and committing a new `ItineraryRevision` only upon verified provider confirmation.

---

## 3. Complete Route Map

### Public & Discovery Routes
| Route | Purpose | Audience |
|---|---|---|
| `/` | Unforgettable flagship landing page with interactive search, connected journey showcase, recovery demo, B2C/B2B paths, trust & footer | All visitors |
| `/search` | Unified multi-modal search (Flight, Train, Bus, Cab, Hotel, Activity) + filters + offer comparison + book-to-trip drawer | Visitors & Authenticated users |
| `/login` | High-craft sign-in experience with account context | Unauthenticated |
| `/register` | Onboarding flow for Personal Traveler (B2C) or Agency/Corporate (B2B) | Unauthenticated |

### Traveler Core & Signature Flows
| Route | Purpose | Audience |
|---|---|---|
| `/dashboard` | Traveler Command Home: active journey health, upcoming trips, alerts, quick search, payment & refund ledger | B2C Traveler / All logged-in |
| `/trips` | Trip portfolio + interactive Multi-City Trip Builder | Authenticated |
| `/trips/[tripId]` | Signature **Connected Journey** workspace: interactive timeline, dependency edges, buffers, add-booking drawer, disruption simulator/feed, revision history | Trip Owner / Org Member |
| `/trips/[tripId]/recovery` | Signature **Disruption Recovery Command Center**: cascading impact graph, ranked options, before-vs-after comparison, refund/cost matrix, approve & provider-verified execute | Trip Owner / Authorized Agent |
| `/checkout` | Transparent price breakdown, cancellation policy snapshot, idempotent payment & provider confirmation | Authenticated |

### B2B & Platform Operations Workspaces
| Route | Purpose | Audience |
|---|---|---|
| `/organizations` | Organization directory & creation (Agency / Corporate) | B2B Users |
| `/organizations/[orgId]` | Team roster, role permissions, spending caps | Org Members / Admins |
| `/agency` | **Travel Agency Dashboard**: client roster, active managed journeys, booking management, live disruption triage queue, recovery approvals, team activity, revenue/commission summary | `agency_agent` / `org_admin` |
| `/corporate` | **Corporate Travel Dashboard**: employee travel roster, trip & recovery approval queue, travel policy compliance rules, spending limits & expense breakdown, reports | `corporate_manager` / `finance_viewer` / `org_admin` |
| `/admin` | **Platform Admin Console**: users & organizations directory, provider adapter health & capability matrix, platform-wide booking & disruption monitor, financial operations ledger, immutable audit logs | `platform_admin` / authorized operator view |

---

## 4. UI/UX Design System

### 4.1 Aesthetic Direction: "Aerospace Editorial & Precision FinTech"
- **Philosophy:** Precision instrumentation meets modern luxury travel editorial. Surfaces are crisp, quiet, and spacious so itinerary status, route geometry, and financial deltas read instantaneously. No noisy neon rainbow gradients, no cluttered boxes.
- **Typography:**
  - `--font-headline`: `Plus Jakarta Sans` (weights 600, 700, 800; tight `-0.025em` tracking on display headings).
  - `--font-sans`: `Inter` (weights 400, 500, 600; clean legibility across forms, cards, tables).
  - `--font-mono`: `JetBrains Mono` (weights 500, 600; IATA codes, PNRs, flight/train IDs, UTC/local times, currency figures, provenance tags).
- **Theme Tokens (CSS Variables with `.dark` and `.light` root classes, persisted to `localStorage`):**

| Token | Light Mode | Dark Mode (Midnight Navy) | Usage |
|---|---|---|---|
| `--bg-canvas` | `#F7F9FC` | `#060A13` | Primary page canvas |
| `--bg-surface` | `#FFFFFF` | `#0C1322` | Primary elevated cards & panels |
| `--bg-surface-elevated` | `#F1F5F9` | `#121C31` | Secondary nested cards, table headers |
| `--bg-surface-glass` | `rgba(255, 255, 255, 0.84)` | `rgba(12, 19, 34, 0.84)` | Sticky nav & overlay headers |
| `--text-primary` | `#0B1324` | `#F1F5F9` | Headings, primary data |
| `--text-secondary` | `#475569` | `#94A3B8` | Descriptions, metadata |
| `--text-muted` | `#64748B` | `#64748B` | Captions, placeholders |
| `--border-subtle` | `#E2E8F0` | `rgba(148, 163, 184, 0.14)` | Card frames, dividers |
| `--border-strong` | `#CBD5E1` | `rgba(148, 163, 184, 0.28)` | Inputs, hover states |
| `--accent-primary` | `#0284C7` | `#38BDF8` | Primary CTAs, active route paths |
| `--accent-secondary` | `#0D9488` | `#2DD4BF` | Verified status, recovery savings |
| `--accent-violet` | `#4F46E5` | `#818CF8` | Intelligence/ranking highlights |
| `--status-safe` | `#059669` | `#34D399` | Confirmed, healthy buffer |
| `--status-warn` | `#D97706` | `#FBBF24` | Tight buffer, delayed, estimated |
| `--status-danger` | `#DC2626` | `#F87171` | Cancelled, infeasible, critical disruption |

### 4.2 Shape, Spacing & Elevation
- **Radius:** Buttons & inputs `8px` (`rounded-lg`); cards `14px` (`rounded-xl`); hero panels `20px` (`rounded-2xl`); status/provenance badges `9999px` (`rounded-full`).
- **Shadows:** Light mode uses subtle hairline borders + soft `0 4px 20px -4px rgba(15,23,42,0.06)` on hover/modals. Dark mode relies on crisp `1px` top-edge highlights and surface value stepping (`#060A13` -> `#0C1322` -> `#121C31`) rather than heavy drop shadows.
- **Provenance Badges (Mandatory Everywhere):**
  - `LIVE PROVIDER`: Emerald indicator
  - `SANDBOX`: Electric Sky indicator
  - `DEMO ESTIMATE`: Indigo/Violet indicator
  - `SIMULATED EVENT`: Amber indicator
  - `NEEDS VERIFICATION`: Neutral Slate indicator

---

## 5. Component Architecture (`frontend/src/`)

```text
frontend/src/
├── app/                              # Next.js App Router pages (all routes above)
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx              # Adaptive Topbar (public/traveler) + Workspace Rail (B2B/Admin) + Mobile Nav
│   │   ├── ThemeToggle.tsx           # Accessible Dark/Light mode switcher with persisted preference
│   │   └── Footer.tsx                # Multi-column trust & ecosystem footer
│   ├── ui/
│   │   ├── Button.tsx                # Consistent primary/secondary/ghost/danger variants
│   │   ├── Card.tsx                  # Surface variants + elevation levels
│   │   ├── Badge.tsx                 # Status & Provenance badges (strict data honesty)
│   │   ├── Modal.tsx / Drawer.tsx    # Accessible animated overlays & slide-over inspection sheets
│   │   ├── Skeleton.tsx              # Shimmer loading skeletons for cards, timelines, tables
│   │   └── EmptyErrorState.tsx       # Clear empty, error (with request_id), and success feedback
│   ├── landing/
│   │   ├── HeroSearchSection.tsx     # Interactive multi-modal search + route map preview + headline
│   │   ├── ConnectedJourneyPreview.tsx # Interactive animated Delhi->Mumbai->Pune showcase
│   │   ├── RecoveryDemoSection.tsx   # Interactive disruption simulation & before/after toggle
│   │   └── EcosystemSections.tsx     # Categories, Destinations, How It Works, B2B Solutions, Trust
│   ├── itinerary/
│   │   ├── JourneyTimeline.tsx       # Expandable connected booking timeline with animated connectors
│   │   ├── RouteMapVisualizer.tsx    # Interactive SVG multi-city corridor map with active node states
│   │   ├── BufferIndicator.tsx       # Connection margin & risk visualizer (healthy/tight/infeasible)
│   │   ├── AddItemModal.tsx          # Manual leg/meeting builder with timezone & buffer validation
│   │   └── RevisionHistoryDrawer.tsx # Immutable itinerary revision diff viewer
│   ├── recovery/
│   │   ├── DisruptionAlertBanner.tsx # Active disruption severity & provenance alert
│   │   ├── ImpactCascadeGraph.tsx    # Visual dependency cascade (DIRECT -> DOWNSTREAM -> AT_RISK)
│   │   ├── RecoveryOptionCard.tsx    # Ranked proposal with score breakdown & WHY explanation
│   │   └── BeforeAfterCompare.tsx    # Side-by-side original vs proposed timeline comparison & approval
│   ├── booking/
│   │   ├── SearchWorkbench.tsx       # Unified search across 6 modes with filters & sorting
│   │   ├── OfferCard.tsx             # Carrier/property card with fare breakdown & provenance badge
│   │   └── CheckoutDrawer.tsx        # Policy snapshot, idempotent payment & booking confirmation
│   └── dashboards/
│       ├── TravelerDashboard.tsx
│       ├── AgencyDashboard.tsx
│       ├── CorporateDashboard.tsx
│       └── AdminDashboard.tsx
├── context/
│   ├── AuthContext.tsx               # Preserved auth state + role helpers
│   └── ThemeContext.tsx              # Dark/Light persistence (`plan_hogaya_theme`) + system default
└── lib/
    ├── api.ts                        # Extended typed API client preserving existing auth/request-ID handling
    ├── format.ts                     # INR/currency minor-unit formatter, UTC -> local IANA timezone formatter
    └── motion.ts                     # Framer Motion presets respecting `prefers-reduced-motion`
```

---

## 6. Responsive Design Plan

- **Desktop (`1280px+`):** Full multi-column layouts (`12-col` grid), persistent `248px` collapsible left workspace rail on dashboards, side-by-side Original vs Proposed recovery split view, persistent interactive corridor map beside the timeline.
- **Laptop (`1024px–1279px`):** Compact rail or streamlined top workspace switcher, `2-column` master-detail itinerary and recovery panels.
- **Tablet (`768px–1023px`):** Top bar navigation + contextual slide-over drawers for checkout and revision inspection; `2-column` dashboard KPIs; stacked recovery comparison with segmented Original/Proposed toggle.
- **Mobile (`<768px` - iOS & Android):**
  - Mobile-first vertical journey cards with swipe-friendly expandable details and clear `44px+` touch targets.
  - Bottom navigation bar inside authenticated workspaces (`Home`, `Search`, `Trips`, `Alerts`, `More`) plus full-screen bottom sheets for filters, booking details, and recovery authorization.
  - No horizontal table overflow—tables convert into structured mobile summary cards.

---

## 7. Phased Implementation Plan (Steps 3–7)

1. **Backend Domain Completion (Preserving Phase 1 Contracts):**
   - Extend `trips` with `ItineraryItem`, `BookingDependency`, `ItineraryRevision`, `ItineraryRevisionItem` + cycle-detecting DAG + buffer evaluator.
   - Add `providers` (sandbox/fixture multi-modal catalog & adapter registry), `bookings` (6 typed detail models), `finance` (policy evaluator, idempotent payments, refund state machine, append-only ledger, invoices), `recovery` (disruptions, impact traversal, ranked recovery plans, approval gate, provider-confirmed execution), and `operations` (notifications, support tickets, agency/corporate/admin aggregation endpoints).
   - Add Alembic migration `002_phases2_to_7_full_domain.py` + deterministic starter demo trip/seeder endpoint for safe explicit demo exploration (clearly tagged `DEMO_ESTIMATE` / `SANDBOX` / `SIMULATED_EVENT`).
2. **Design System, Theme & Navigation Foundation (Step 4a):**
   - ThemeProvider (`dark`/`light` persistence), CSS variables, Tailwind semantic classes, Framer Motion reduced-motion presets, AppShell, Footer, UI primitives.
3. **Redesigned Landing Page & Core Traveler Journey (Step 4b):**
   - Flagship `/` landing page (all 9 required sections + interactive search + connected journey showcase + interactive recovery demo).
   - Refined `/login`, `/register`, `/dashboard`, `/trips` (with multi-stop builder).
4. **Booking, Connected Itinerary & Disruption Recovery (Step 5):**
   - `/search` & `/checkout` connected to `/api/v1/search/{category}`, `/api/v1/trips/{tripId}/bookings`, `/api/v1/payments/intents`.
   - `/trips/[tripId]` Connected Journey Timeline + Interactive Route Map + Dependency Graph + Buffer Analyzer + Revision History.
   - `/trips/[tripId]/recovery` Disruption Recovery Command Center + Impact Cascade + Ranked Recommendations + Before/After Comparison + Approval & Provider-Verified Execution.
5. **Agency, Corporate & Admin Experiences (Step 6):**
   - `/agency`, `/corporate`, `/admin`, plus refined `/organizations` & `/organizations/[orgId]` backed by real API endpoints.
6. **End-to-End Verification (Step 7):**
   - Comprehensive Backend `pytest` suite covering Phases 1–7 (auth, DAG cycle rejection, bookings, payments/refunds, impact traversal, unauthorized-execution block, provider-confirmed revision commit, role dashboards).
   - Frontend `vitest` suite + TypeScript check + `next build`.
   - Live browser/API smoke verification across routes, theme toggle, responsiveness, and backend connectivity.
