# Plan_Hogaya — Travel Disruption Recovery Engine

Full-stack decision-support application built from the Travel Disruption Recovery Engine specs (`01-PRD.md` through `08-Mumbai-Navi-Mumbai-Transport-Fare-Research.md`) and operational design system (`resolvetrip_operational_design_system/DESIGN.md`).

## Architecture

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS
  - Public Marketing & Interactive Scenario Portal (`/`)
  - Auth, Onboarding Wizard, Account Profile & Org Admin (`/auth`, `/onboarding`, `/profile`, `/org-admin`)
  - Operational Recovery Workspace (`/workspace`): Cases, Trip & Dependency Graph, Impact Review, Recovery Option Comparison, Review & Apply, Revision & Decision History, and Mumbai/MMR Ground Fare Estimator.
- **Backend (`backend/`)**: Python 3.14 + FastAPI + SQLAlchemy 2.0 + Alembic
  - PostgreSQL production schema (`backend/sql/001_schema.sql`) with SQLite zero-setup dev mode.
  - Cycle-checked dependency graph, deterministic impact analysis (preserving `unknown` / `needs_verification` states), weighted recovery candidate ranking, idempotent decision application, immutable itinerary revisions, and Mumbai/MMR tariff calculator (`Mumbai-Navi-Mumbai-Fare-Rules.csv`).

## Local Development

### 1. Backend
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs: `http://127.0.0.1:8000/docs`

### 2. Frontend
```powershell
npm --prefix frontend run dev
```
App URL: `http://localhost:5173`

Demo operator login (pre-seeded):
- Email: `sarah.jenkins@horizontravel.com`
- Password: `ResolveTrip2026!` (or click **Demo Agent** / **Open Demo Workspace**).

## Production Deployment (Docker Compose + PostgreSQL)

```bash
cp .env.example .env
# Update APP_SECRET_KEY before deploying
docker compose up --build -d
```
- Web app: `http://localhost:8080`
- API health: `http://localhost:8000/api/v1/health`

## Verification Tests

```powershell
# Backend API & engine tests
backend\.venv\Scripts\pytest.exe backend\tests -c backend\pytest.ini -v

# Frontend unit & component tests + production build
npm --prefix frontend test
npm --prefix frontend run build
```
