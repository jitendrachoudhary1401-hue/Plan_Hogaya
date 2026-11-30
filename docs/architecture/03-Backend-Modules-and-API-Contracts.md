# Plan_Hogaya — Backend Modules & API Contracts

**Stack:** Python 3.12+ · FastAPI · SQLAlchemy 2 · Pydantic v2 · Alembic · PostgreSQL · Redis · Celery

---

## 1. Modular Monolith Package Layout

```text
backend/
├── app/
│   ├── main.py                     # App factory, CORS, request-ID & error envelope middleware
│   ├── core/
│   │   ├── config.py               # pydantic-settings (no hardcoded secrets)
│   │   ├── security.py             # Argon2/PBKDF2 hashing, JWT access/refresh tokens, RBAC deps
│   │   ├── database.py             # SQLAlchemy 2 engine, session factory, transactional helpers
│   │   ├── redis_client.py         # Cache, idempotency locks, Celery integration
│   │   └── errors.py               # Machine-readable ApiError + request_id envelope
│   ├── modules/
│   │   ├── identity/               # Users, auth, organizations, members, roles, travelers
│   │   ├── trips/                  # Trips, itinerary items, dependency DAG, revisions
│   │   ├── bookings/               # Unified booking service + flight/train/cab/hotel/bus/activity
│   │   ├── providers/              # Base adapter ABCs + sandbox/demo adapters + event logs
│   │   ├── recovery/               # Disruption ingestion, impact traversal, plan ranking, execution
│   │   ├── finance/                # Policy engine, payment intents, refunds, append-only ledger, invoices
│   │   └── operations/             # Notifications, audit logs, support tickets
│   ├── workers/
│   │   ├── celery_app.py           # Celery configuration
│   │   └── tasks.py                # Async disruption polling, webhook handling, invoice generation
│   └── tests/                      # Unit + integration tests by phase
└── alembic/                        # PostgreSQL schema migrations
```

---

## 2. Standard API Response & Error Conventions

- Base Prefix: `/api/v1`
- Timestamps: ISO-8601 UTC (`2026-12-01T15:15:00Z`) alongside `local_timezone` (`Asia/Kolkata`).
- Money: `{ "amount_minor": 1200000, "currency": "INR" }`.
- Error Envelope:
```json
{
  "error": {
    "code": "DEPENDENCY_CYCLE_DETECTED",
    "message": "Linking these items would create a circular dependency.",
    "request_id": "uuid",
    "details": null
  }
}
```

---

## 3. Versioned API Contracts by Phase

### Phase 1: Identity, Auth, Organizations & Base Trips (First Working Milestone)
| Method & Path | Purpose | Auth / Role |
|---|---|---|
| `POST /api/v1/auth/register` | Register B2C or B2B user account | Public |
| `POST /api/v1/auth/login` | Authenticate and issue JWT + session | Public |
| `GET /api/v1/auth/me` | Fetch current user & organization memberships | Authenticated |
| `POST /api/v1/organizations` | Create agency or corporate organization (creator becomes `org_admin`) | Authenticated |
| `GET /api/v1/organizations/{org_id}` | Retrieve organization details & members | Org Member |
| `POST /api/v1/organizations/{org_id}/members` | Add/invite member with explicit role (`org_admin`, `agency_agent`, `corporate_manager`, `finance_viewer`, `traveler`) | `org_admin` |
| `POST /api/v1/trips` | Create a trip (B2C personal or B2B org-scoped) | Authenticated |
| `GET /api/v1/trips` | List trips strictly isolated to caller's user/organization | Authenticated |
| `GET /api/v1/trips/{trip_id}` | Retrieve trip details (enforces ownership/org boundary) | Owner / Org Member |

### Phase 2: Connected Itinerary Engine (DAG)
| Method & Path | Purpose |
|---|---|
| `POST /api/v1/trips/{trip_id}/items` | Add itinerary item with UTC timestamps + IANA timezone |
| `POST /api/v1/trips/{trip_id}/dependencies` | Link predecessor → successor with `required_buffer_minutes` & `estimated_transit_minutes` (rejects cycles/self-links with `422`) |
| `GET /api/v1/trips/{trip_id}/graph` | Return ordered items, dependency edges, detected schedule warnings, and missing-data flags |
| `GET /api/v1/trips/{trip_id}/revisions` | List immutable itinerary revisions (`Revision #1` baseline preserved) |

### Phase 3: Unified Booking Engine & Provider Adapters
| Method & Path | Purpose |
|---|---|
| `POST /api/v1/search/{category}` | Query adapter (`flight|train|cab|hotel|bus|activity`), returning offers tagged with provenance (`LIVE_PROVIDER|SANDBOX|DEMO_ESTIMATE`) |
| `POST /api/v1/trips/{trip_id}/bookings` | Create typed booking + attach detail record + add to itinerary revision |
| `POST /api/v1/cabs/reallocation-check` | Inspect supplier-permitted cab slot release/reallocation eligibility (Phase 3/6 gated, non-fake inventory only) |

### Phase 4: Payments, Policy Rules & Refunds
| Method & Path | Purpose |
|---|---|
| `POST /api/v1/policies/evaluate` | Evaluate cancellation penalty, modification charge, and refund eligibility for a booking |
| `POST /api/v1/payments/intents` | Create idempotent payment intent (`idempotency_key` required) |
| `POST /api/v1/bookings/{booking_id}/refunds` | Request refund and record `ESTIMATED_REFUND` → `REFUND_REQUESTED` → settlement states |
| `GET /api/v1/trips/{trip_id}/ledger` | Return append-only financial ledger & invoices |

### Phase 5–6: Disruption Monitoring, Impact & Recovery Execution
| Method & Path | Purpose |
|---|---|
| `POST /api/v1/trips/{trip_id}/disruptions` | Record actual/simulated disruption and generate `impact_assessments` (`DIRECT`, `DOWNSTREAM`, `AT_RISK`, `SAFE`, `NEEDS_VERIFICATION`, `RECOVERY_PENDING`, `MODIFIED`) |
| `POST /api/v1/disruptions/{disruption_id}/plans` | Generate ranked `recovery_plans` with transparent cost/refund/time/modification score components |
| `POST /api/v1/recovery-plans/{plan_id}/approve` | Record traveler or authorized agent approval (`recovery_approvals`) |
| `POST /api/v1/recovery-plans/{plan_id}/execute` | Execute permitted provider modifications, record `recovery_executions`, and commit a new `itinerary_revision` only after provider confirmation |

### Phase 7: Agency, Corporate & Platform Admin Dashboards
| Method & Path | Purpose |
|---|---|
| `GET /api/v1/agency/overview` | Customer bookings, active journeys, commission & disruption triage queue |
| `GET /api/v1/corporate/policies` | Travel approval workflows, spending limits, employee monitoring & finance export |
| `GET /api/v1/admin/providers` | Provider adapter health, capability matrix, and support ticket escalations |
