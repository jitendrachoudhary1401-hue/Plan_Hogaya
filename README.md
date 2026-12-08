<div align="center">

# ✈️ Plan_Hogaya

### **Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.**

*Unified multi-modal travel booking, dependency-aware itinerary orchestration, and human-authorized disruption recovery for travelers, travel agencies (TMCs), and corporate teams.*

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](frontend/package.json)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](frontend/package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](frontend/tsconfig.json)
[![FastAPI](https://img.shields.io/badge/FastAPI-Modular_Monolith-009688?style=for-the-badge&logo=fastapi&logoColor=white)](backend/app/main.py)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16_%2F_SQLite-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](docker-compose.yml)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](frontend/tailwind.config.ts)

[Architecture](#-system-architecture) · [6-Stage Flow](#-the-6-stage-travel-lifecycle) · [Route Map](#-frontend-route-map) · [Backend Modules](#-backend-modular-monolith) · [Quickstart](#-local-setup) · [Deploy](#-deployment-vercel--render)

</div>

---

## ⚡ Why Plan_Hogaya Exists

Traditional travel platforms split a single trip across disconnected airline, rail, cab, and hotel confirmations. When a flight delays by 135 minutes, the traveler is left manually calculating missed airport transfers, hotel late check-in cutoffs, and onward rail connections.

**Plan_Hogaya models the entire journey as a connected Directed Acyclic Graph (DAG):**

```text
[DEL → BOM Flight] ──(45m buffer)──▶ [BOM T2 Cab] ──(20m check-in)──▶ [Taj Lands End] ──▶ [BKC Meeting] ──▶ [CSMT → Pune Train]
       │                                  │                                 │
  +135m Delay                        AT_RISK (-90m)                    DOWNSTREAM
       │                                  │                                 │
       └──────────────▶  Disruption Recovery Command Center  ◀──────────────┘
                         ├── Option 1: Express Rebook + Smart Cab Reallocation (Saves 80m)
                         ├── Option 2: Cancel & Weather-Resilient Corridor (Est. Refund)
                         └── Option 3: Hold Primary Ticket + Shift Downstream Window
```

> [!IMPORTANT]
> **Strict Data Integrity:** Plan_Hogaya never presents sandbox inventory as live availability, never marks estimated refunds as settled, and **never executes a booking modification without explicit human approval and verified provider confirmation**.

---

## 🔄 The 6-Stage Travel Lifecycle

```mermaid
flowchart LR
    S1["01 · DISCOVER<br/>Multi-modal search"] --> S2["02 · PLAN<br/>Multi-city stops & dates"]
    S2 --> S3["03 · BOOK<br/>Itemized checkout & PNR"]
    S3 --> S4["04 · CONNECT<br/>DAG & transfer buffers"]
    S4 --> S5["05 · MONITOR<br/>Journey health & alerts"]
    S5 --> S6["06 · RECOVER<br/>Ranked plans & approval"]
    S6 -.->|"Provider Confirmed<br/>New Revision #N"| S4
```

| Stage | Experience | Core Capabilities |
| :--- | :--- | :--- |
| **01 · Discover** | Unified Search | Search **Flights, Trains, Buses, Hotels, Cabs & Activities** with filtering, sorting & provenance tags |
| **02 · Plan** | Multi-Stop Builder | Create personal (`B2C`) or org-scoped (`Agency` / `Corporate`) multi-city itineraries with IANA timezones |
| **03 · Book** | Transparent Checkout | Base fare + taxes + service fee breakdown, cancellation policy snapshot, idempotent payment capture |
| **04 · Connect** | Journey Timeline & Map | Visual connected timeline, acyclic dependency linking (`422` cycle guard), buffer health & immutable revisions |
| **05 · Monitor** | Traveler & Ops Hub | Real-time health (`HEALTHY`, `WATCH`, `AT_RISK`, `DISRUPTED`, `NEEDS_VERIFICATION`) & notification feed |
| **06 · Recover** | Command Center | Cascading impact traversal, ranked recovery options with *"Why recommended"*, before/after diff & approval gate |

---

## 🏗 System Architecture

```mermaid
flowchart TB
    subgraph FE["Frontend · Next.js 16 + React 19 + TypeScript + Tailwind"]
        Public["Landing & Search<br/>/ · /search"]
        Traveler["Traveler Workspace<br/>/dashboard · /trips · /recovery · /checkout"]
        B2B["B2B & Admin Portals<br/>/agency · /corporate · /admin · /organizations"]
    end

    subgraph BE["Backend · FastAPI Modular Monolith (/api/v1)"]
        Auth["identity<br/>JWT · Orgs · RBAC"]
        Trips["trips<br/>DAG · Buffers · Revisions"]
        Prov["providers<br/>Sandbox Adapters"]
        Book["bookings<br/>6 Typed Modalities"]
        Fin["finance<br/>Policies · Ledger · Refunds"]
        Rec["recovery<br/>Impact · Rank · Execute"]
        Ops["operations<br/>Audit · Alerts · B2B Views"]
    end

    subgraph Data["Persistence & Cache"]
        DB[("PostgreSQL 16 / SQLite<br/>SQLAlchemy 2 + Alembic")]
        Redis[("Redis 7<br/>Locks & Celery Broker")]
    end

    FE -->|"REST JSON + Bearer JWT"| BE
    BE --> DB
    BE --> Redis
```

---

## 🧭 Frontend Route Map

| Group | Route | Purpose |
| :--- | :--- | :--- |
| **Public** | `/` | Flagship landing page: 6-mode search, interactive `DEL → BOM → PNQ` map & live recovery preview |
| **Public** | `/search` | Unified multi-modal search workbench with filters, fare breakdown & attach-to-trip checkout |
| **Auth** | `/login`, `/register` | Session authentication & B2C / B2B onboarding |
| **Traveler** | `/dashboard` | Linear/Vercel-inspired Traveler Overview: 4-metric strip, spotlight bar, journeys table, alerts & ledger |
| **Traveler** | `/trips` | Multi-stop trip builder & portfolio + 1-click `Delhi → Mumbai → Pune` sandbox demo seeder |
| **Traveler** | `/trips/[tripId]` | Signature **Connected Journey**: expandable legs, corridor topology map, dependency linker & revisions |
| **Traveler** | `/trips/[tripId]/recovery` | Signature **Recovery Command Center**: impact cascade, ranked options, before/after diff & approval gate |
| **Traveler** | `/checkout` | Append-only financial ledger, GST invoices & `ESTIMATED_REFUND` / `REFUND_REQUESTED` tracker |
| **B2B** | `/organizations`, `/organizations/[orgId]` | Agency & Corporate workspace creation, member invitations, RBAC roles & spending limits |
| **B2B** | `/agency` | Travel Agency (TMC) console: client roster, disruption triage queue, team activity & commission metrics |
| **B2B** | `/corporate` | Corporate Travel portal: employee caps, versioned policy rules, approval queue & expense overview |
| **Admin** | `/admin` | Platform & Org Admin console: provider adapter matrix, user/org directory, tickets & audit explorer |

---

## 🧩 Backend Modular Monolith

Entry point: [`backend/app/main.py`](backend/app/main.py) (`app.main:app`)

| Module | Location | Key Responsibilities & Contracts |
| :--- | :--- | :--- |
| **`identity`** | `backend/app/modules/identity/` | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, organizations & RBAC (`org_admin`, `agency_agent`, `corporate_manager`, `finance_viewer`, `traveler`) |
| **`trips`** | `backend/app/modules/trips/` | `POST/GET /trips`, `/items`, `/dependencies` (BFS cycle detection), `/graph`, `/revisions`, `/demo/seed` |
| **`providers`** | `backend/app/modules/providers/` | `POST /search/{category}`, `GET /providers` — 7 seeded sandbox adapters (`flight`, `train`, `cab`, `hotel`, `bus`, `activity`, `payment`) |
| **`bookings`** | `backend/app/modules/bookings/` | `POST/GET /trips/{id}/bookings`, `POST /cabs/reallocation-check`, `POST /bookings/{id}/cancel` |
| **`finance`** | `backend/app/modules/finance/` | `POST /policies/evaluate`, `POST /payments/intents` (idempotent), `POST /bookings/{id}/refunds`, `GET /trips/{id}/ledger`, `GET /finance/summary` |
| **`recovery`** | `backend/app/modules/recovery/` | `POST/GET /trips/{id}/disruptions`, `POST /disruptions/{id}/plans`, `POST /recovery-plans/{id}/approve`, `POST /recovery-plans/{id}/execute` |
| **`operations`** | `backend/app/modules/operations/` | `/notifications`, `/support-tickets`, `/agency/overview`, `/corporate/overview`, `/corporate/policies`, `/admin/overview` |

---

## 🛡 Data Provenance & Guardrails

| Tag | Meaning | Enforcement |
| :--- | :--- | :--- |
| `SANDBOX` | Deterministic sandbox provider adapter response | Never presented as live GDS/IRCTC inventory |
| `DEMO_ESTIMATE` | Illustrative route, cost, or time projection | Explicitly labeled in UI & API responses |
| `SIMULATED_EVENT` | User-triggered or seeded disruption scenario | Isolated from live carrier feeds |
| `LIVE_PROVIDER` | Reserved for verified external provider integrations | Requires authenticated live webhook/API |
| `NEEDS_VERIFICATION` | Missing timestamp or IANA timezone on leg | Prevents fabricated schedule certainty |

> [!NOTE]
> **Accounts:** There are **no pre-seeded demo login accounts or hardcoded passwords**. Register a real account on `/register`, then click **Seed demo** inside `/dashboard` or `/trips` to generate a full connected sandbox trip under your account.

---

## 📂 Project Structure

<details>
<summary><strong>Click to expand repository layout</strong></summary>

```text
Plan_Hogaya/
├── backend/
│   ├── alembic/versions/
│   │   ├── 001_phase1_identity_and_trips.py
│   │   └── 002_phases2_to_7_full_domain.py
│   ├── app/
│   │   ├── core/               # config, database, security, redis_client, errors
│   │   ├── modules/            # identity, trips, providers, bookings, finance, recovery, operations
│   │   └── main.py             # FastAPI app entrypoint, health checks & CORS
│   └── tests/                  # test_phase1.py + test_phases2_to_7.py
├── frontend/
│   ├── public/images/          # Curated destination visuals
│   └── src/
│       ├── app/                # Next.js App Router pages (/, /search, /dashboard, /trips, /agency, /corporate, /admin)
│       ├── components/         # layout (AppShell, Footer, ThemeToggle), ui, landing, itinerary
│       ├── context/            # AuthContext, ThemeContext
│       ├── lib/                # api.ts (NEXT_PUBLIC_API_URL + getHealth), format.ts, motion.ts
│       └── test/               # phase1.test.tsx + redesign.test.tsx
├── docs/
│   ├── architecture/           # System architecture, ERD, API contracts, checklists
│   └── design/                 # PRODUCT_BLUEPRINT.md
├── IMPLEMENTATION_STATUS.md    # Live stage-by-stage completion tracker
├── docker-compose.yml          # PostgreSQL 16 + Redis 7
└── .env.example                # Environment template
```

</details>

---

## 💻 Local Setup

### 1. Environment
```powershell
copy .env.example .env
# Optional: supply PostgreSQL DATABASE_URL & REDIS_URL (defaults to local SQLite backend/plan_hogaya_dev.db)
```

### 2. Backend (FastAPI + Alembic)
```powershell
cd backend
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 3. Frontend (Next.js)
```powershell
npm --prefix frontend run dev
```

Open **[http://localhost:3000](http://localhost:3000)** (API proxy rewrites `/api/v1/*` to `http://127.0.0.1:8000` automatically in development).

---

## ☁️ Deployment (Vercel + Render)

| Service | Root Directory | Start / Build Command | Required Environment Variables |
| :--- | :--- | :--- | :--- |
| **Render (Backend)** | `backend` | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` | `DATABASE_URL`, `APP_SECRET_KEY`, `CORS_ORIGINS=http://localhost:3000,https://plan-hogaya.vercel.app`, `CORS_ORIGIN_REGEX=https://plan-hogaya(-[a-z0-9-]+)?\.vercel\.app` |
| **Vercel (Frontend)** | `frontend` | `npm run build` | `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com` |

---

## ✅ Verification Commands

```powershell
# Backend suite (Phases 1–7 + CORS preflight verification)
backend\.venv\Scripts\pytest.exe backend\tests -c backend\pytest.ini -v

# Frontend unit & UI component tests
npm --prefix frontend test

# Frontend TypeScript check & production bundle
npm --prefix frontend run build
```

---

<details>
<summary><strong>📚 Architecture & Design Reference Index</strong></summary>

- [Product Flow, Route Map & Design System Blueprint](docs/design/PRODUCT_BLUEPRINT.md)
- [Implementation Status Tracker](IMPLEMENTATION_STATUS.md)
- [System Architecture](docs/architecture/01-System-Architecture.md)
- [PostgreSQL ER Diagram & Data Model](docs/architecture/02-Database-Schema-and-ERD.md)
- [Backend Modules & API Contracts](docs/architecture/03-Backend-Modules-and-API-Contracts.md)
- [Web & Mobile Architecture](docs/architecture/04-Web-and-Mobile-Architecture.md)
- [Phased Implementation Checklist](docs/architecture/05-Implementation-Checklist.md)

</details>
