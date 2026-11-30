# Technical Requirements Document

## Travel Disruption Recovery Engine

**Version:** 1.0 · **Target:** Hackathon MVP · **Architecture status:** Proposed

## 1. Technical objective

Build a small, explainable application that turns an itinerary and a disruption into an impact graph, risk findings, and ranked recovery candidates. Keep provider integrations behind replaceable adapters so the demo can run on curated fixture data and production integrations can be added later.

## 2. Proposed architecture

```text
Agent / Traveler Web UI
        │ HTTPS JSON API
Application API ─── Authentication / tenant context (prototype stub)
        ├── Itinerary service ─── relational database
        ├── Impact analysis service ─── dependency traversal + time/location rules
        ├── Recovery planner ─── candidate catalog + feasibility filters + scoring
        └── Provider adapter interface ─── mock data in MVP; integrations later
```

Recommended prototype stack: React/TypeScript web client, a TypeScript or Python REST API, and PostgreSQL. A single deployable application is sufficient for the hackathon; keep logical modules separate without introducing microservices. If the team already has a preferred stack, preserve the API and domain boundaries and substitute the implementation technology.

## 3. Core domain model

- **Trip:** traveler context, dates, currency, timezone, tenant.
- **Booking:** transport, lodging, transfer, activity, or event with time/location and policy facts.
- **Dependency:** directed relationship between bookings, such as “transfer follows flight,” with required buffer and explanatory label.
- **Disruption:** reported event affecting a booking or trip, with source and confidence.
- **Impact finding:** affected booking, severity, path, and reason.
- **Recovery option:** proposed booking changes and derived cost/time/policy effects.
- **Decision:** selected option, actor, timestamp, and resulting itinerary revision.
- **Alternative inventory item:** mock or provider-sourced candidate with validity window and provenance.

See `05-Backend-Schema.md` for the proposed relational schema.

## 4. API requirements

Use versioned JSON endpoints and return stable identifiers. All date-times use ISO 8601 with offsets; persist normalized UTC plus the booking’s IANA timezone when known.

| Method and path | Purpose |
|---|---|
| `GET /api/v1/trips` | List trips visible to the current user/tenant. |
| `POST /api/v1/trips` | Create a trip and optional initial bookings. |
| `GET /api/v1/trips/{tripId}` | Fetch itinerary, dependencies, warnings, and revision. |
| `POST /api/v1/trips/{tripId}/bookings` | Add a booking. |
| `POST /api/v1/trips/{tripId}/dependencies` | Add a dependency edge. |
| `POST /api/v1/trips/{tripId}/disruptions` | Record a disruption and return impact findings. |
| `POST /api/v1/trips/{tripId}/recovery-options` | Generate ranked options from a disruption. |
| `POST /api/v1/trips/{tripId}/decisions` | Select an option and create a new itinerary revision. |
| `GET /api/v1/demo-scenarios` | List available synthetic demo cases. |

Standard errors should include a machine-readable code, human-readable message, and request ID. Validate tenant/trip access before every read or write.

## 5. Impact analysis

1. Resolve the disrupted booking and mark it directly affected.
2. Traverse outgoing dependency edges; use a visited set to avoid cycles and cap traversal depth for malformed graphs.
3. For each downstream booking, evaluate temporal feasibility using predecessor end, location transfer duration (if supplied), and dependency buffer.
4. Classify findings as `direct`, `downstream`, or `at_risk`; attach the relationship path and a short rule-based explanation.
5. Preserve uncertainty: missing duration, location, timezone, or status yields `unknown`/`needs_review`, not a fabricated conclusion.

The graph is stored as relational edges. A graph database is unnecessary for the MVP.

## 6. Recovery candidate generation and ranking

- Source candidates from a curated fixture catalog associated with the disrupted service/type.
- Filter candidates that violate hard constraints: incompatible dates, impossible chronology, missing required connection buffer, or user-specified hard preference.
- Calculate incremental cost only when candidate and original cost inputs are available. Keep refunds, cancellation penalties, and credits as separate amounts.
- Rank remaining options with a configurable weighted score across delay, out-of-pocket estimate, convenience, policy impact, and number of changed bookings.
- Return each score component and its underlying facts; do not return only an opaque score.
- If facts are missing, mark the option estimate as partial and require agent verification.

Weights are product configuration, not hidden model behavior. No generative model is required for the MVP. If a language model is later used to summarize, it must only summarize structured findings and must not invent availability, policy terms, prices, or eligibility.

## 7. Data and integration strategy

MVP uses synthetic trips, fixture alternatives, and explicit policy snippets. Each external-data field should have source, retrieved-at time, and confidence when integrations are introduced. Provider adapters should normalize data into the internal booking and alternative formats. Live GDS/airline/hotel/weather integrations are a later phase after access, commercial terms, and data freshness requirements are validated.

## 8. Security, privacy, and reliability

- Require authentication and tenant-scoped authorization before production use; prototype may use a clearly marked local/demo identity.
- Use parameterized database access, input validation, secrets from environment/secret storage, and TLS in deployment.
- Minimize personal information and avoid real passenger identifiers in demo fixtures.
- Record important decisions and itinerary revisions in an append-only audit history.
- Backups, retention, deletion, incident response, and regulatory obligations must be defined before production launch.
- Use idempotency keys for decision application and future provider actions.

## 9. Observability

Capture request ID, tenant ID, trip ID, analysis duration, candidate count, warnings, and outcome. Do not log passport, payment, or unnecessary traveler data. Track empty candidate sets and data-quality gaps separately from application failures.

## 10. Deployment and environments

- Local/demo: one application, seeded synthetic data, no external provider dependency.
- Staging: isolated database and test credentials, feature flags for integrations.
- Production: managed secrets, restricted access, monitoring, backups, audit retention, and tenant isolation review.

## 11. Technical acceptance criteria

- API can load a fixture trip and return bookings plus dependency edges.
- A disruption endpoint returns direct and traversed impacts with reasons.
- Recovery generation returns feasible, explainable options or a structured no-options result.
- Applying a selected option creates a new revision and decision record without overwriting the original state.
- Invalid times, missing required fields, unauthorized trip access, and malformed dependency graphs produce safe, understandable errors.
