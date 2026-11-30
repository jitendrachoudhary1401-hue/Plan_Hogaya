# Plan_Hogaya — System Architecture Document

**Tagline:** *"Book Your Journey. Connect Every Booking. Recover When Things Go Wrong."*  
**Architecture Style:** Modular Monolith (Phase 1–7) with clean service boundaries, async Celery workers, and adapter isolation  
**Target Markets:** India-first (INR minor units, IST/UTC storage, domestic air/rail/cab/bus/hotel workflows), designed for global multi-currency/multi-timezone expansion.

---

## 1. High-Level Topology

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        Web["Next.js Web App<br/>(B2C Traveler + Agency + Corporate + Admin)"]
        Mobile["React Native + Expo App<br/>(iOS & Android Traveler Companion)"]
    end

    subgraph Edge["API & Realtime Edge"]
        API["FastAPI Modular Monolith<br/>REST /api/v1 + WebSocket Alerts"]
        Auth["Auth / JWT / RBAC / Org Isolation"]
    end

    subgraph Core["Modular Monolith Domain Modules"]
        Identity["Identity & Org Module"]
        Trips["Connected Itinerary & DAG Engine"]
        Booking["Unified Booking & Reallocation Engine"]
        Recovery["Disruption Monitor & Recovery Planner"]
        Finance["Policy, Payment & Refund Ledger"]
        Ops["Notifications, Audit & Support"]
    end

    subgraph Async["Cache, Queue & Background Workers"]
        Redis["Redis<br/>(Cache, Rate Limits, Idempotency, Broker)"]
        Celery["Celery Workers & Beat<br/>(Disruption Polling, Provider Retries, Ledger Sync)"]
    end

    subgraph Data["Primary Persistence & Storage"]
        PG[("PostgreSQL 16<br/>Transactional Source of Truth")]
        Obj["Object Storage (S3/MinIO)<br/>Tickets, Invoices, Traveler Docs"]
    end

    subgraph Adapters["Provider Adapter Layer (Replaceable Interfaces)"]
        FlightAd["Flight Adapter<br/>(Amadeus / NDC / Sandbox)"]
        TrainAd["Train Adapter<br/>(Authorized IRCTC Partner)"]
        CabAd["Cab & Reallocation Adapter<br/>(Uber / Regional Mobility)"]
        HotelAd["Hotel Adapter<br/>(Hotelbeds / PMS)"]
        PayAd["Payment Adapter<br/>(Razorpay / Stripe)"]
    end

    Web --> API
    Mobile --> API
    API --> Auth
    Auth --> Core
    Core --> PG
    Core --> Obj
    Core --> Redis
    API --> Celery
    Celery --> Redis
    Celery --> PG
    Booking --> Adapters
    Recovery --> Adapters
    Finance --> PayAd
```

---

## 2. Core Architectural Principles

1. **Modular Monolith First:** All 7 domain modules (`identity`, `trips`, `bookings`, `providers`, `recovery`, `finance`, `operations`) live inside one versioned FastAPI codebase with explicit internal interfaces and zero cross-module direct table writes outside service boundaries.
2. **Data Provenance & Truthfulness:** Every inventory quote, disruption event, and refund state carries explicit provenance (`LIVE_PROVIDER`, `SANDBOX`, `DEMO_ESTIMATE`, `SIMULATED_EVENT`). Missing timestamps or timezones always yield `NEEDS_VERIFICATION`—never fabricated certainty.
3. **Human-in-the-Loop & Provider-Confirmed Execution:** Recovery plans are ranked proposals until authorized (`recovery_approvals`). Confirmed provider modifications only transition booking/revision states after verified provider responses (`recovery_executions`).
4. **Strict Multi-Tenant Isolation (B2C + B2B):** Personal B2C trips scope to `owner_user_id` (`organization_id IS NULL`), while Agency and Corporate trips scope to `organization_id` with membership + role enforcement on every query and mutation.
5. **Financial & Temporal Rigor:**
   - All timestamps stored as UTC `TIMESTAMPTZ` paired with the original IANA timezone string (e.g., `Asia/Kolkata`).
   - All monetary values stored as integer minor units (`BIGINT`, e.g., paise for `INR`) plus ISO 4217 currency code, backed by an append-only `financial_ledger`.
   - Idempotency keys enforced on booking creation, payment capture, refund initiation, and recovery execution.

---

## 3. Data & Execution Flow Boundaries

| Layer | Responsibility | Forbidden Coupling |
|---|---|---|
| **Next.js / Expo** | Presentation, form validation, optimistic UI feedback, timezone localization | Never computes authoritative prices, refund eligibility, or booking confirmation status locally |
| **FastAPI Routers** | Auth/RBAC guards, Pydantic request validation, request-ID logging, transaction scoping | Never contains graph traversal math or raw SQL across unrelated modules |
| **Domain Services** | Dependency DAG rules, impact traversal, policy evaluation, ledger posting, state machines | Never imports FastAPI `Request` or HTTP framework types |
| **Provider Adapters** | Translates internal contracts to external flight/rail/cab/hotel/payment protocols | Never mutates core trip revisions directly; returns normalized DTOs + provenance |
| **Celery Workers** | Async disruption feed ingestion, webhook verification, scheduled buffer checks, ticket/invoice PDFs | Never executes unapproved financial or booking mutations |

---

## 4. Infrastructure & Deployment Target

- **Primary Database:** PostgreSQL 16 (UUID PKs via `gen_random_uuid()`, JSONB for extensible provider payloads/evidence, row-level tenant filtering in repository layer).
- **Cache & Broker:** Redis 7 (session revocation blocklist, idempotency locks, Celery broker/result backend, short-lived quote caching tagged with retrieval timestamp).
- **Object Storage:** S3-compatible bucket (MinIO in local Docker) for boarding passes, rail e-tickets, GST invoices, and traveler ID documents.
- **Observability:** Structured JSON logs (`request_id`, `user_id`, `organization_id`, `trip_id`, `duration_ms`), OpenTelemetry-ready tracing hooks, `/health` (liveness) and `/ready` (PostgreSQL + Redis check).
