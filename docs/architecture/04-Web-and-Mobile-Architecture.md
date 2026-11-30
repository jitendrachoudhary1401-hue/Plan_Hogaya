# Plan_Hogaya — Web (Next.js) & Mobile (React Native / Expo) Structure

---

## 1. Web Application (`web/` — Next.js App Router + TypeScript + Tailwind CSS)

```text
web/
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   │   └── page.tsx                  # Landing page: 1) Book all modes, 2) Connect itinerary, 3) Intelligent recovery
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   └── organizations/new/page.tsx
│   │   ├── (b2c)/
│   │   │   ├── trips/page.tsx            # Upcoming trips & active journey status
│   │   │   ├── trips/[tripId]/page.tsx   # Connected itinerary graph, tickets, disruption alerts & recovery approval
│   │   │   └── search/page.tsx           # Flights, trains, cabs, hotels, buses, activities search
│   │   ├── (b2b)/
│   │   │   ├── agency/page.tsx           # Customers, bookings, disruption queue, commissions
│   │   │   ├── corporate/page.tsx        # Employee travel profiles, approvals, policy limits, finance reports
│   │   │   └── admin/page.tsx            # Platform provider adapters, health, support tickets
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                           # Shared accessible buttons, provenance badges, modals, tables
│   │   ├── itinerary/                    # Dependency graph, buffer warnings, revision diff viewer
│   │   ├── recovery/                     # Impact assessment cards, ranked recovery plan comparison
│   │   └── finance/                      # Refund status tracker, ledger breakdown, payment checkout
│   ├── lib/
│   │   ├── api-client.ts                 # Typed fetch wrapper with JWT refresh & request-ID error parsing
│   │   ├── provenance.ts                 # LIVE_PROVIDER / SANDBOX / DEMO_ESTIMATE / SIMULATED_EVENT badges
│   │   └── formatting.ts                 # UTC -> local IANA timezone + integer minor currency formatting
│   └── types/                            # Shared TypeScript contracts aligned with FastAPI Pydantic schemas
└── package.json
```

### Key UX Rules Enforced in Web UI
- **Landing Page Clarity:** Immediately communicates (1) unified booking across flights, trains, cabs, and hotels, (2) single connected itinerary graph, and (3) intelligent disruption recovery.
- **Role-Targeted Dashboards:**
  - **B2C Traveler:** Prioritizes upcoming trips, active journey status, tickets, and pending recovery approvals.
  - **Travel Agency:** Prioritizes customers, bookings, disruption alerts, approval requests, and commissions.
  - **Corporate:** Prioritizes policy compliance, approval queues, spending limits, and finance reports.
- **Provenance Badges:** Every search offer, disruption alert, and refund state displays its exact source/status badge without hiding uncertainty.

---

## 2. Mobile Application (`mobile/` — React Native + Expo + TypeScript)

```text
mobile/
├── app/
│   ├── _layout.tsx                       # Auth guard, push notification listener, theme provider
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── register.tsx
│   ├── (tabs)/
│   │   ├── index.tsx                     # Active journey & upcoming trips home
│   │   ├── itinerary.tsx                 # Vertical connected timeline with live buffer badges
│   │   ├── alerts.tsx                    # Disruption notifications & 1-tap plan comparison/approval
│   │   └── profile.tsx                   # Traveler documents, preferences, trip history
│   └── trips/[tripId]/
│       ├── recovery/[disruptionId].tsx   # Compare ranked plans, extra payment/refund delta, approve/reject
│       └── tickets.tsx                   # Offline-cached confirmations & QR/PNR references
├── src/
│   ├── api/                              # Shared API client targeting FastAPI /api/v1
│   ├── components/                       # Native timeline cards, status pills, biometric confirm sheet
│   └── store/                            # Secure token storage (expo-secure-store) + query cache
└── package.json
```

---

## 3. Monorepo Target Layout

```text
Plan_Hogaya/
├── docs/architecture/                    # Architecture, ERD, API contracts, phase checklist
├── backend/                              # Python FastAPI + SQLAlchemy 2 + Alembic + Celery
├── web/                                  # Next.js + React + TypeScript + Tailwind CSS
├── mobile/                               # React Native + Expo + TypeScript (Phase 8)
├── infra/                                # Dockerfiles, compose (Postgres, Redis, Celery, MinIO), CI/CD
└── .env.example
```
