# Backend Schema

## Travel Disruption Recovery Engine

**Version:** 1.0 · **Database proposal:** PostgreSQL · **IDs:** UUIDs

## 1. Schema conventions

- Store timestamps as `timestamptz` (UTC-normalized) and retain an IANA timezone name for local display when known.
- Store monetary values as integer minor units plus ISO 4217 currency; never use floating-point amounts.
- Use soft status transitions for operational records; preserve revisions and decisions for auditability.
- Store provider/demo provenance and retrieval time for data that may be stale.
- JSONB is reserved for provider-specific metadata and extensible rule evidence, not core relationships.

## 2. Entity relationship overview

```text
tenants 1──* users
tenants 1──* trips 1──* bookings
                       ├──* dependencies (booking → booking)
                       ├──* disruptions
                       ├──* itinerary_revisions ──* revision_bookings
                       └──* recovery_options ──* recovery_option_changes
disruptions 1──* impact_findings
recovery_options 1──* recovery_option_changes
trips 1──* decisions ──> recovery_option + itinerary_revision
```

## 3. Tables

### `tenants`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Tenant/customer organization. |
| `name` | TEXT | Display name. |
| `created_at` | TIMESTAMPTZ | Creation time. |
| `settings` | JSONB | Supported preferences and scoring weights. |

### `users`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | User identifier. |
| `tenant_id` | UUID FK | References `tenants.id`. |
| `email` | CITEXT | Unique within tenant. |
| `display_name` | TEXT | Agent/manager display name. |
| `role` | TEXT | Constrained: `agent`, `manager`, `admin`. |
| `created_at` | TIMESTAMPTZ | Creation time. |

### `trips`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Trip identifier. |
| `tenant_id` | UUID FK | Tenant boundary. |
| `traveler_label` | TEXT | Minimize sensitive personal data; synthetic in demo. |
| `start_date`, `end_date` | DATE | Trip date range. |
| `display_timezone` | TEXT | IANA timezone, e.g. `Asia/Kolkata`. |
| `currency` | CHAR(3) | ISO 4217 preferred display currency. |
| `status` | TEXT | `active`, `completed`, `archived`. |
| `current_revision_id` | UUID nullable | Current working itinerary revision. |
| `created_at`, `updated_at` | TIMESTAMPTZ | Audit timestamps. |

### `bookings`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Internal booking identifier. |
| `trip_id` | UUID FK | Owning trip. |
| `kind` | TEXT | `flight`, `rail`, `hotel`, `transfer`, `activity`, `event`, `other`. |
| `provider_name` | TEXT nullable | Provider or demo label. |
| `provider_reference` | TEXT nullable | Avoid storing secrets or full ticket credentials. |
| `title` | TEXT | Human-readable description. |
| `status` | TEXT | `planned`, `confirmed`, `disrupted`, `cancelled`, `completed`, `replaced`. |
| `starts_at`, `ends_at` | TIMESTAMPTZ nullable | Scheduled interval. |
| `timezone` | TEXT nullable | IANA local timezone. |
| `origin_name`, `origin_code` | TEXT nullable | Location/station/airport. |
| `destination_name`, `destination_code` | TEXT nullable | Location/station/airport. |
| `location_lat`, `location_lon` | NUMERIC nullable | Optional map/routing use. |
| `estimated_price_minor` | BIGINT nullable | Amount in minor units. |
| `currency` | CHAR(3) nullable | ISO 4217. |
| `cancellation_policy` | TEXT nullable | Human-readable known policy summary. |
| `refund_terms` | JSONB | Structured amount/conditions when known. |
| `source_type` | TEXT | `manual`, `demo`, or integration identifier. |
| `source_retrieved_at` | TIMESTAMPTZ nullable | Freshness marker. |
| `metadata` | JSONB | Provider-specific attributes. |
| `created_at`, `updated_at` | TIMESTAMPTZ | Audit timestamps. |

### `dependencies`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Edge identifier. |
| `trip_id` | UUID FK | Supports tenant-scoped validation. |
| `predecessor_booking_id` | UUID FK | Booking that must happen first. |
| `successor_booking_id` | UUID FK | Booking relying on predecessor. |
| `relationship_type` | TEXT | `connection`, `transfer`, `check_in`, `schedule`, `other`. |
| `minimum_buffer_minutes` | INTEGER | Non-negative required slack. |
| `transfer_duration_minutes` | INTEGER nullable | Known travel time between locations. |
| `label` | TEXT | Explanation shown to user. |
| `created_at` | TIMESTAMPTZ | Creation time. |

Constraint: predecessor and successor differ; unique edge per pair/type; validate that both bookings belong to `trip_id` and reject cycles in application logic.

### `disruptions`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Disruption identifier. |
| `trip_id` | UUID FK | Affected trip. |
| `booking_id` | UUID FK nullable | Null for trip-wide disruptions such as weather. |
| `type` | TEXT | `delay`, `cancellation`, `missed_connection`, `hotel_cancelled`, `activity_cancelled`, `transfer_failure`, `weather`, `traveler_change`, `other`. |
| `severity` | TEXT | `low`, `medium`, `high`, `critical`, `unknown`. |
| `status` | TEXT | `open`, `analyzed`, `resolved`, `dismissed`. |
| `occurred_at` | TIMESTAMPTZ nullable | Event time. |
| `estimated_delay_minutes` | INTEGER nullable | Non-negative. |
| `description` | TEXT | User-entered or normalized description. |
| `source_type` | TEXT | `agent`, `traveler`, `demo`, integration name. |
| `confidence` | NUMERIC(4,3) nullable | 0 to 1 when meaningful. |
| `source_retrieved_at` | TIMESTAMPTZ nullable | Freshness. |
| `created_by` | UUID FK nullable | Actor. |
| `created_at` | TIMESTAMPTZ | Creation time. |

### `impact_findings`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Finding identifier. |
| `disruption_id` | UUID FK | Trigger disruption. |
| `booking_id` | UUID FK | Affected booking. |
| `impact_type` | TEXT | `direct`, `downstream`, `at_risk`, `unknown`. |
| `severity` | TEXT | `low`, `medium`, `high`, `critical`, `unknown`. |
| `reason` | TEXT | Explainable user-facing reason. |
| `dependency_path` | JSONB | Ordered booking IDs / edge labels. |
| `evidence` | JSONB | Times, buffers, and rule inputs used. |
| `analysis_revision` | INTEGER | Incremented per re-analysis. |
| `created_at` | TIMESTAMPTZ | Finding time. |

### `alternative_inventory`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Candidate identifier. |
| `trip_id` | UUID FK nullable | Null for reusable demo catalog entries. |
| `kind` | TEXT | Booking kind. |
| `provider_name` | TEXT | Provider/demo label. |
| `title` | TEXT | Candidate description. |
| `starts_at`, `ends_at` | TIMESTAMPTZ nullable | Candidate schedule. |
| `origin_code`, `destination_code` | TEXT nullable | Candidate route. |
| `price_minor` | BIGINT nullable | Candidate price estimate. |
| `currency` | CHAR(3) nullable | ISO 4217. |
| `availability_status` | TEXT | `available`, `estimated`, `unknown`, `unavailable`. |
| `policy_summary` | TEXT nullable | Known terms. |
| `source_type` | TEXT | `demo` or integration name. |
| `source_retrieved_at` | TIMESTAMPTZ nullable | Freshness. |
| `confidence` | NUMERIC(4,3) nullable | 0 to 1. |
| `metadata` | JSONB | Extension fields. |

### `recovery_options`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Option identifier. |
| `trip_id` | UUID FK | Trip. |
| `disruption_id` | UUID FK | Disruption analyzed. |
| `based_on_revision_id` | UUID FK | Itinerary revision used for generation. |
| `rank` | INTEGER | Rank within analysis. |
| `title` | TEXT | Short option label. |
| `summary` | TEXT | Explanation. |
| `estimated_extra_cost_minor` | BIGINT nullable | Net estimate when calculable. |
| `currency` | CHAR(3) nullable | Currency. |
| `estimated_delay_minutes` | INTEGER nullable | Relative to original plan. |
| `convenience_score` | NUMERIC(4,3) nullable | Document scoring scale. |
| `affected_booking_count` | INTEGER | Number changed/affected. |
| `policy_impact` | TEXT nullable | Refund/penalty summary. |
| `score_components` | JSONB | Explainable component scores and weights. |
| `assumptions` | JSONB | Missing/stale data and caveats. |
| `status` | TEXT | `proposed`, `selected`, `rejected`, `stale`. |
| `created_at` | TIMESTAMPTZ | Generation time. |

### `recovery_option_changes`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Change identifier. |
| `recovery_option_id` | UUID FK | Parent option. |
| `action` | TEXT | `replace`, `reschedule`, `cancel`, `add`, `keep`. |
| `original_booking_id` | UUID FK nullable | Booking affected. |
| `alternative_inventory_id` | UUID FK nullable | Candidate selected for this step. |
| `proposed_booking` | JSONB | Normalized proposed values for preview/revision. |
| `cost_delta_minor` | BIGINT nullable | Change cost. |
| `refund_estimate_minor` | BIGINT nullable | Separate from cost. |
| `currency` | CHAR(3) nullable | ISO 4217. |
| `reason` | TEXT | Explanation. |

### `itinerary_revisions` and `revision_bookings`

`itinerary_revisions`: `id UUID PK`, `trip_id UUID FK`, `revision_number INTEGER`, `parent_revision_id UUID nullable`, `created_by UUID nullable`, `reason TEXT`, `created_at TIMESTAMPTZ`; unique `(trip_id, revision_number)`.

`revision_bookings`: `revision_id UUID FK`, `booking_id UUID FK nullable`, `snapshot JSONB`, `change_type TEXT`, `PRIMARY KEY (revision_id, booking_id)` where booking ID is present. Snapshot preserves booking values as they stood in that revision, including proposed additions.

### `decisions`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | Decision identifier. |
| `trip_id` | UUID FK | Trip. |
| `disruption_id` | UUID FK | Trigger event. |
| `recovery_option_id` | UUID FK | Selected option. |
| `resulting_revision_id` | UUID FK | Revision created on apply. |
| `actor_user_id` | UUID FK nullable | Agent who applied the plan. |
| `traveler_acknowledged` | BOOLEAN | Whether traveler accepted, if captured. |
| `notes` | TEXT nullable | Decision notes. |
| `idempotency_key` | TEXT nullable | Prevent duplicate application. |
| `created_at` | TIMESTAMPTZ | Decision time. |

## 4. Indexes and integrity

- Index `trips(tenant_id, status, start_date)`.
- Index `bookings(trip_id, starts_at)` and `bookings(provider_reference)` where reference is present.
- Index `dependencies(trip_id, predecessor_booking_id)` and `dependencies(trip_id, successor_booking_id)`.
- Index `disruptions(trip_id, status, created_at DESC)`.
- Index `impact_findings(disruption_id, severity)` and `recovery_options(disruption_id, rank)`.
- Enforce tenant ownership in service layer or row-level security for production.
- Use foreign keys and check constraints for nonnegative duration, prices where applicable, valid confidence, and valid enums.

## 5. Example API shape: recovery option

```json
{
  "id": "uuid",
  "rank": 1,
  "title": "Reschedule airport transfer",
  "estimatedExtraCost": { "amountMinor": 1200, "currency": "USD" },
  "estimatedDelayMinutes": 15,
  "affectedBookingCount": 1,
  "availability": "estimated",
  "scoreComponents": { "cost": 0.82, "time": 0.74, "convenience": 0.9, "itineraryChange": 0.95 },
  "assumptions": ["Demo estimate; confirm with provider before booking"]
}
```

## 6. Migration order

Create tenants/users → trips → bookings → dependencies → disruptions/findings → alternatives → recovery options/changes → itinerary revisions/snapshots → decisions. Seed synthetic demo trips and alternatives only after base tables exist.
