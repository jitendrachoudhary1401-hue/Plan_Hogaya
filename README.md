# Plan_Hogaya

**Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.**

Unified Travel Booking, Connected Itinerary Management & Intelligent Disruption Recovery Platform (Hybrid B2C + B2B).

---

## Documentation & Blueprints
- [Product Flow, Route Map & Design System Blueprint](docs/design/PRODUCT_BLUEPRINT.md)
- [Implementation Status](IMPLEMENTATION_STATUS.md)
- [System Architecture](docs/architecture/01-System-Architecture.md)
- [PostgreSQL ER Diagram & Data Model](docs/architecture/02-Database-Schema-and-ERD.md)
- [Backend Modules & API Contracts](docs/architecture/03-Backend-Modules-and-API-Contracts.md)
- [Web & Mobile Architecture](docs/architecture/04-Web-and-Mobile-Architecture.md)
- [Phased Implementation Checklist](docs/architecture/05-Implementation-Checklist.md)

---

## Platform Overview & Implemented Modules

### Backend (`backend/`)
FastAPI modular monolith using SQLAlchemy 2, Alembic (`001_phase1` → `002_phases2_to_7`), Pydantic v2, PyJWT, and PostgreSQL/SQLite + Redis configuration:
- **`identity`**: Registration, login, JWT auth, B2C/B2B organizations, RBAC roles (`org_admin`, `agency_agent`, `corporate_manager`, `finance_viewer`, `traveler`), member spending caps.
- **`trips`**: Multi-stop trips, `itinerary_items`, acyclic `booking_dependencies` (cycle/self-link rejection, transfer buffer calculation, `NEEDS_VERIFICATION` flagging), immutable `itinerary_revisions`, and sandbox demo seeding (`POST /api/v1/trips/demo/seed`).
- **`providers`**: Sandbox provider registry and search/execution adapters across `flight`, `train`, `cab`, `hotel`, `bus`, `activity`, and `payment` (`POST /api/v1/search/{category}`, `GET /api/v1/providers`).
- **`bookings`**: Typed booking records (`flight_details`, `train_details`, `cab_details`, `hotel_details`, `bus_details`, `activity_details`), cab slot reallocation eligibility checks, and cancellations.
- **`finance`**: Policy evaluation, idempotent payment intents, refund state machine (`ESTIMATED_REFUND` → `REFUND_REQUESTED`), append-only `financial_ledger`, and invoices.
- **`recovery`**: Disruption ingestion, downstream dependency graph traversal (`DIRECT`, `AT_RISK`, `DOWNSTREAM`, `SAFE`, `NEEDS_VERIFICATION`), ranked recovery plans, explicit human approval gate, and provider-confirmed execution before committing new itinerary revisions.
- **`operations`**: Audit logs, notifications, support tickets, and role-scoped `/api/v1/agency/overview`, `/api/v1/corporate/overview`, `/api/v1/corporate/policies`, and `/api/v1/admin/overview` endpoints.

### Frontend (`frontend/`)
Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS + Framer Motion + Lucide icons:
- **Dual-Mode Design System**: Persisted Midnight Navy Dark Mode and Editorial Light Mode (`plan_hogaya_theme`), local `@fontsource` typography (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`), responsive AppShell with desktop workspace rail and mobile bottom dock.
- **Public & Discovery Routes**: `/` (flagship 9-section landing page with interactive search, Delhi → Mumbai → Pune connected journey showcase, and interactive recovery demo), `/search` (6-mode search, filtering, fare breakdown, attach-to-trip checkout), `/login`, `/register`.
- **Traveler Routes**: `/dashboard` (traveler hub, alerts, demo seeder, payment & refund summary), `/trips` (multi-stop trip builder), `/trips/[tripId]` (connected timeline, interactive corridor map, dependency linker, revision history), `/trips/[tripId]/recovery` (Disruption Recovery Command Center with before/after comparison & approval gate), `/checkout` (financial ledger & invoices).
- **B2B & Admin Routes**: `/organizations`, `/organizations/[orgId]`, `/agency` (TMC disruption triage & commission console), `/corporate` (employee caps, policy rules & approval queue), `/admin` (provider registry, users/orgs & audit explorer).

### Data Provenance & Integrity
All quotes, disruptions, and refund states explicitly display provenance badges (`SANDBOX`, `DEMO_ESTIMATE`, `SIMULATED_EVENT`, `LIVE_PROVIDER`). Recovery plans require explicit authorization before execution and only commit new itinerary revisions after provider confirmation.

---

## Local Setup

1. Copy `.env.example` to `.env` and supply your `DATABASE_URL`, `REDIS_URL`, and `APP_SECRET_KEY` (if omitted, local development defaults to SQLite `backend/plan_hogaya_dev.db`).
2. Run backend migrations & API:
   ```powershell
   cd backend
   .\.venv\Scripts\alembic.exe upgrade head
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
   ```
3. Run Next.js frontend:
   ```powershell
   npm --prefix frontend run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Verification Commands

```powershell
# Backend unit & integration tests (Phases 1–7)
backend\.venv\Scripts\pytest.exe backend\tests -c backend\pytest.ini -v

# Frontend unit & component tests
npm --prefix frontend test

# Frontend TypeScript check & production build
npm --prefix frontend run build
```
