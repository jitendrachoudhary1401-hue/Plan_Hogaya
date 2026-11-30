# Plan_Hogaya

**Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.**

Unified Travel Booking, Connected Itinerary Management & Intelligent Disruption Recovery Platform (Hybrid B2C + B2B).

## Architecture Documentation
- [System Architecture](docs/architecture/01-System-Architecture.md)
- [PostgreSQL ER Diagram & Data Model](docs/architecture/02-Database-Schema-and-ERD.md)
- [Backend Modules & API Contracts](docs/architecture/03-Backend-Modules-and-API-Contracts.md)
- [Web & Mobile Architecture](docs/architecture/04-Web-and-Mobile-Architecture.md)
- [Phased Implementation Checklist](docs/architecture/05-Implementation-Checklist.md)

## Phase 1 Status (Identity, Organizations & Base Trips)
- **Backend (`backend/`)**: FastAPI modular monolith (`identity`, `trips`, `operations`), SQLAlchemy 2, Alembic, PostgreSQL/Redis config.
- **Frontend (`frontend/`)**: Next.js App Router + React + TypeScript + Tailwind CSS.
- **Milestone 1 Flows**: Register, Login, Create Organization, Add Members with Roles, Create Trip, Retrieve & View Trip.

## Local Setup

1. Copy `.env.example` to `.env` and supply your PostgreSQL `DATABASE_URL`, `REDIS_URL`, and `APP_SECRET_KEY`.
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
4. Run Phase 1 verification tests:
   ```powershell
   backend\.venv\Scripts\pytest.exe backend\tests -c backend\pytest.ini -v
   npm --prefix frontend test
   npm --prefix frontend run build
   ```
