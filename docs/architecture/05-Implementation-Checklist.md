# Plan_Hogaya — Phased Implementation Checklist

Strictly phased delivery: each phase must be tested and verified before advancing to the next.

---

## Pre-Phase Gate (Architecture & Design Complete)
- [x] System architecture document (`01-System-Architecture.md`)
- [x] PostgreSQL ER diagram & 7-domain table definitions (`02-Database-Schema-and-ERD.md`)
- [x] Backend modular monolith structure & versioned API contracts (`03-Backend-Modules-and-API-Contracts.md`)
- [x] Web (Next.js) & Mobile (Expo) application structure (`04-Web-and-Mobile-Architecture.md`)
- [x] Phased implementation checklist (`05-Implementation-Checklist.md`)
- [ ] User confirmation on greenfield directory layout (replace existing Vite prototype vs. parallel `web/` + greenfield `backend/`)

---

## Phase 1: Project Foundation, Database, Auth & Organization Management (Milestone 1)
- [x] Configure Docker Compose with **PostgreSQL 16** + **Redis 7** + **Alembic** migrations.
- [x] Implement Identity & Base Trips SQLAlchemy 2 models (`users`, `organizations`, `roles`, `organization_members`, `travelers`, `trips`, `trip_travelers`, `audit_logs`).
- [x] Implement `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/me` with secure password hashing & JWT sessions.
- [x] Implement `/api/v1/organizations` creation and `/api/v1/organizations/{org_id}/members` role assignment (`org_admin`, `agency_agent`, `corporate_manager`, `finance_viewer`, `traveler`).
- [x] Implement `/api/v1/trips` create, list, and retrieve with strict B2C/B2B tenant isolation.
- [x] Scaffold **Next.js** `frontend/` app (in-place per A1) with landing page, register/login, organization creation/member management, and trip creation/viewing.
- [x] **Phase 1 Gate Tests:** Verify user registration, login, org creation, member role addition, trip creation, trip retrieval, and cross-tenant access denial.

## Phase 2: Connected Itinerary Engine & Dependency Graph
- [ ] Implement `itinerary_items`, `booking_dependencies`, `itinerary_revisions`, `itinerary_revision_items`.
- [ ] Implement DAG cycle/self-link prevention, tight/infeasible buffer detection, missing timestamp/timezone flagging (`NEEDS_VERIFICATION`), and `Revision #1` baseline snapshots.
- [ ] Build Web visual dependency graph & timeline builder.
- [ ] **Phase 2 Gate Tests:** Cycle rejection, buffer math, missing-data uncertainty preservation, revision immutability.

## Phase 3: Unified Booking Engine & Provider Adapters
- [ ] Implement `bookings` + typed detail tables (`flight_details`, `train_details`, `cab_details`, `hotel_details`, `bus_details`, `activity_details`) + `providers` registry tables.
- [ ] Define provider-independent ABCs for Flight, Train, Cab, Hotel, Bus, and Activity adapters with explicit provenance tags (`LIVE_PROVIDER`, `SANDBOX`, `DEMO_ESTIMATE`).
- [ ] Implement smart cab reallocation eligibility interface (supplier-verified only, double-allocation lock via Redis/PostgreSQL).
- [ ] **Phase 3 Gate Tests:** Multi-modal booking creation, provenance labeling, reallocation concurrency lock.

## Phase 4: Payments, Policy Engine & Refunds
- [ ] Implement `policy_rules`, `policy_versions`, `payment_intents`, `payments`, `refunds`, `financial_ledger`, `invoices`.
- [ ] Build deterministic policy evaluation engine (cancellation windows, penalties, modification fees, corporate caps) and refund state machine (`ESTIMATED_REFUND` → `REFUND_COMPLETED`/`REFUND_REJECTED`).
- [ ] Implement Razorpay/payment adapter interface with idempotency keys and append-only ledger balancing.
- [ ] **Phase 4 Gate Tests:** Policy fee/refund calculations, idempotent payment intents, ledger integrity.

## Phase 5: Disruption Monitoring & Cascading Impact Analysis
- [ ] Implement `disruptions`, `impact_assessments`, `provider_events`, and Celery background polling/webhook tasks.
- [ ] Implement downstream graph traversal classifying `DIRECT`, `DOWNSTREAM`, `AT_RISK`, `SAFE`, `NEEDS_VERIFICATION`, `RECOVERY_PENDING`, `MODIFIED`.
- [ ] **Phase 5 Gate Tests:** Simulated & event-driven disruption ingestion, cascade classification accuracy.

## Phase 6: Recovery Recommendations, Approval & Execution
- [ ] Implement `recovery_plans`, `recovery_actions`, `recovery_approvals`, `recovery_executions`.
- [ ] Implement weighted ranking (additional cost, completion time, modification count, convenience, reliability) + explicit approval workflow + provider-confirmed execution before committing new `itinerary_revision`.
- [ ] **Phase 6 Gate Tests:** Ranking explainability, unauthorized-execution block, provider-confirmed revision commit.

## Phase 7: Agency, Corporate & Platform Admin Dashboards
- [ ] Build Agency workspace (multi-customer trips, commissions, disruption queue, approval requests).
- [ ] Build Corporate portal (employee profiles, travel approvals, spending limits, finance reports).
- [ ] Build Platform Admin console (provider health, support tickets, audit explorer).
- [ ] **Phase 7 Gate Tests:** Role-based UI & API access across B2C, Agency, Corporate, and Admin roles.

## Phase 8: Mobile App (React Native + Expo) & Production Hardening
- [ ] Scaffold `mobile/` Expo TypeScript app (active journey, timeline, push disruption alerts, plan approval, offline tickets).
- [ ] Configure CI/CD pipeline, object storage (S3/MinIO), Redis/Celery monitoring, and production deployment verification.
