# Plan_Hogaya — PostgreSQL ER Diagram & Data Model Specification

**Database Engine:** PostgreSQL 16+ · **Primary Keys:** UUID (`gen_random_uuid()`) · **Timezones:** UTC `TIMESTAMPTZ` + IANA `TEXT` · **Money:** `BIGINT` minor units + `CHAR(3)` ISO 4217.

---

## 1. Complete Entity-Relationship Diagram (7 Domains)

```mermaid
erDiagram
    %% 1. IDENTITY
    users ||--o{ organization_members : "belongs to"
    organizations ||--o{ organization_members : "has"
    roles ||--o{ organization_members : "assigns"
    users ||--o{ travelers : "owns profile"
    organizations ||--o{ travelers : "manages corporate/agency"
    travelers ||--o{ traveler_documents : "holds"

    %% 2. TRIPS & CONNECTED ITINERARY
    users ||--o{ trips : "creates"
    organizations ||--o{ trips : "owns B2B"
    trips ||--o{ trip_travelers : "includes"
    travelers ||--o{ trip_travelers : "travels on"
    trips ||--o{ itinerary_items : "contains"
    itinerary_items ||--o{ booking_dependencies : "predecessor"
    itinerary_items ||--o{ booking_dependencies : "successor"
    trips ||--o{ itinerary_revisions : "versions"
    itinerary_revisions ||--o{ itinerary_revision_items : "snapshots"

    %% 3. BOOKINGS
    itinerary_items ||--o| bookings : "links"
    providers ||--o{ bookings : "supplies"
    bookings ||--o| flight_details : "has"
    bookings ||--o| train_details : "has"
    bookings ||--o| cab_details : "has"
    bookings ||--o| hotel_details : "has"
    bookings ||--o| bus_details : "has"
    bookings ||--o| activity_details : "has"

    %% 4. PROVIDERS
    providers ||--o{ provider_capabilities : "exposes"
    providers ||--o{ provider_events : "emits"
    providers ||--o{ provider_requests : "logs"

    %% 5. RECOVERY
    trips ||--o{ disruptions : "experiences"
    disruptions ||--o{ impact_assessments : "produces"
    disruptions ||--o{ recovery_plans : "generates"
    recovery_plans ||--o{ recovery_actions : "steps"
    recovery_plans ||--o{ recovery_approvals : "requires"
    recovery_plans ||--o{ recovery_executions : "executes"

    %% 6. FINANCE
    trips ||--o{ payment_intents : "initiates"
    payment_intents ||--o{ payments : "settles"
    bookings ||--o{ refunds : "refunds"
    trips ||--o{ financial_ledger : "records"
    trips ||--o{ invoices : "bills"
    policy_rules ||--o{ policy_versions : "versions"

    %% 7. OPERATIONS
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "acts"
    trips ||--o{ support_tickets : "escalates"
```

---

## 2. Domain-by-Domain Table Definitions & Relationships

### Domain 1: IDENTITY
1. `users`: `id (UUID PK)`, `email (CITEXT UNIQUE)`, `password_hash`, `full_name`, `phone`, `account_type (b2c|b2b_user|platform_admin)`, `is_verified`, `is_active`, `created_at`, `updated_at`.
2. `organizations`: `id (UUID PK)`, `name`, `org_type (agency|corporate)`, `slug (UNIQUE)`, `gstin_or_tax_id (nullable)`, `default_currency CHAR(3)`, `default_timezone`, `settings JSONB`, `created_at`.
3. `roles`: `id (UUID PK)`, `code (UNIQUE: org_admin|agency_agent|corporate_manager|finance_viewer|traveler)`, `name`, `permissions JSONB`.
4. `organization_members`: `id (UUID PK)`, `organization_id FK`, `user_id FK`, `role_id FK`, `status (invited|active|suspended)`, `spending_limit_minor BIGINT nullable`, `created_at`, `UNIQUE(organization_id, user_id)`.
5. `travelers`: `id (UUID PK)`, `user_id FK nullable`, `organization_id FK nullable`, `full_name`, `email`, `phone`, `date_of_birth DATE nullable`, `nationality CHAR(2) nullable`, `preferences JSONB`, `created_at`.
6. `traveler_documents`: `id (UUID PK)`, `traveler_id FK`, `doc_type (passport|pan|aadhaar_masked|visa)`, `doc_number_encrypted`, `expiry_date DATE nullable`, `issuing_country CHAR(2)`, `storage_key nullable`, `created_at`.

### Domain 2: TRIPS (Connected Itinerary Engine)
7. `trips`: `id (UUID PK)`, `reference_code (UNIQUE)`, `owner_user_id FK`, `organization_id FK nullable`, `title`, `trip_mode (b2c|agency|corporate)`, `origin_city`, `destination_city`, `start_date DATE`, `end_date DATE`, `primary_timezone`, `currency CHAR(3)`, `status (draft|active|disrupted|completed|cancelled)`, `current_revision_id UUID nullable`, `created_at`, `updated_at`.
8. `trip_travelers`: `trip_id FK`, `traveler_id FK`, `is_primary BOOLEAN`, `PRIMARY KEY(trip_id, traveler_id)`.
9. `itinerary_items`: `id (UUID PK)`, `trip_id FK`, `booking_id FK nullable`, `item_type (flight|train|cab|hotel|bus|activity|custom)`, `title`, `sequence_order INT`, `scheduled_start_utc TIMESTAMPTZ nullable`, `scheduled_end_utc TIMESTAMPTZ nullable`, `actual_start_utc TIMESTAMPTZ nullable`, `actual_end_utc TIMESTAMPTZ nullable`, `local_timezone TEXT nullable`, `location_name`, `location_code`, `latest_feasible_arrival_utc TIMESTAMPTZ nullable`, `dependency_status (DIRECT|DOWNSTREAM|AT_RISK|SAFE|NEEDS_VERIFICATION|RECOVERY_PENDING|MODIFIED)`, `data_provenance (LIVE_PROVIDER|SANDBOX|DEMO_ESTIMATE|MANUAL)`, `created_at`, `updated_at`.
10. `booking_dependencies`: `id (UUID PK)`, `trip_id FK`, `predecessor_item_id FK`, `successor_item_id FK`, `dependency_type (transfer|connection|check_in|schedule)`, `required_buffer_minutes INT CHECK (>=0)`, `estimated_transit_minutes INT nullable CHECK (>=0)`, `status (healthy|tight|infeasible|unknown)`, `notes`, `CHECK (predecessor_item_id <> successor_item_id)`, `UNIQUE(trip_id, predecessor_item_id, successor_item_id, dependency_type)`. Cycles rejected in service DAG validator.
11. `itinerary_revisions`: `id (UUID PK)`, `trip_id FK`, `revision_number INT`, `parent_revision_id FK nullable`, `trigger_type (initial|booking_added|disruption_recovery|manual_edit)`, `created_by_user_id FK`, `summary`, `created_at`, `UNIQUE(trip_id, revision_number)`.
12. `itinerary_revision_items`: `id (UUID PK)`, `revision_id FK`, `itinerary_item_id FK nullable`, `change_type (initial|kept|modified|replaced|cancelled|added)`, `snapshot JSONB NOT NULL`.

### Domain 3: BOOKINGS
13. `bookings`: `id (UUID PK)`, `trip_id FK`, `provider_id FK nullable`, `booking_kind (flight|train|cab|hotel|bus|activity)`, `provider_reference`, `status (pending_payment|confirmed|modification_pending|modified|cancelled|failed)`, `total_amount_minor BIGINT`, `currency CHAR(3)`, `cancellation_policy_snapshot JSONB`, `provenance (LIVE_PROVIDER|SANDBOX|DEMO_ESTIMATE)`, `booked_by_user_id FK`, `confirmed_at TIMESTAMPTZ nullable`, `created_at`, `updated_at`.
14. `flight_details`: `booking_id PK/FK`, `airline_code`, `flight_number`, `pnr`, `origin_iata CHAR(3)`, `destination_iata CHAR(3)`, `departure_utc TIMESTAMPTZ`, `arrival_utc TIMESTAMPTZ`, `cabin_class`, `fare_brand`, `baggage_allowance JSONB`.
15. `train_details`: `booking_id PK/FK`, `train_number`, `train_name`, `pnr`, `boarding_station_code`, `alighting_station_code`, `departure_utc TIMESTAMPTZ`, `arrival_utc TIMESTAMPTZ`, `travel_class`, `quota`.
16. `cab_details`: `booking_id PK/FK`, `vehicle_category`, `pickup_address`, `dropoff_address`, `pickup_utc TIMESTAMPTZ`, `estimated_dropoff_utc TIMESTAMPTZ`, `grace_wait_minutes INT`, `slot_reallocation_eligible BOOLEAN DEFAULT FALSE`, `released_from_booking_id UUID nullable`.
17. `hotel_details`: `booking_id PK/FK`, `property_name`, `city`, `check_in_date DATE`, `check_out_date DATE`, `standard_checkin_utc TIMESTAMPTZ`, `late_arrival_hold_until_utc TIMESTAMPTZ nullable`, `room_type`, `meal_plan`.
18. `bus_details`: `booking_id PK/FK`, `operator_name`, `route_number`, `boarding_point`, `dropping_point`, `departure_utc TIMESTAMPTZ`, `arrival_utc TIMESTAMPTZ`, `seat_type`.
19. `activity_details`: `booking_id PK/FK`, `venue_name`, `activity_type`, `start_utc TIMESTAMPTZ`, `end_utc TIMESTAMPTZ`, `party_size INT`, `no_show_cutoff_utc TIMESTAMPTZ nullable`.

### Domain 4: PROVIDERS
20. `providers`: `id (UUID PK)`, `code (UNIQUE)`, `name`, `category (flight|train|cab|hotel|bus|activity|payment)`, `mode (live|sandbox|fixture)`, `is_active BOOLEAN`, `created_at`.
21. `provider_capabilities`: `id (UUID PK)`, `provider_id FK`, `supports_search BOOLEAN`, `supports_hold BOOLEAN`, `supports_modify BOOLEAN`, `supports_cancel BOOLEAN`, `supports_cab_reallocation BOOLEAN`, `metadata JSONB`.
22. `provider_events`: `id (UUID PK)`, `provider_id FK`, `external_event_id`, `event_type`, `payload JSONB`, `received_at TIMESTAMPTZ`, `processed_at TIMESTAMPTZ nullable`.
23. `provider_requests`: `id (UUID PK)`, `provider_id FK`, `correlation_id`, `operation`, `request_summary JSONB`, `response_status INT nullable`, `latency_ms INT nullable`, `created_at`.

### Domain 5: RECOVERY
24. `disruptions`: `id (UUID PK)`, `trip_id FK`, `affected_item_id FK nullable`, `disruption_type (delay|cancellation|missed_connection|weather|supplier_failure|traveler_request)`, `severity (low|medium|high|critical|unknown)`, `delay_minutes INT nullable`, `source_provenance (LIVE_PROVIDER|SIMULATED_EVENT|AGENT_REPORTED)`, `confidence NUMERIC(4,3) nullable`, `status (open|assessed|plan_proposed|approved|executing|resolved|manual_review)`, `description`, `detected_at TIMESTAMPTZ`.
25. `impact_assessments`: `id (UUID PK)`, `disruption_id FK`, `itinerary_item_id FK`, `classification (DIRECT|DOWNSTREAM|AT_RISK|SAFE|NEEDS_VERIFICATION|RECOVERY_PENDING|MODIFIED)`, `severity`, `reason`, `dependency_path JSONB`, `timing_evidence JSONB`, `created_at`.
26. `recovery_plans`: `id (UUID PK)`, `disruption_id FK`, `trip_id FK`, `based_on_revision_id FK`, `rank INT`, `title`, `summary`, `additional_cost_minor BIGINT nullable`, `estimated_refund_minor BIGINT DEFAULT 0`, `net_delta_minor BIGINT nullable`, `currency CHAR(3)`, `arrival_delay_minutes INT nullable`, `modification_count INT`, `score_breakdown JSONB`, `provenance (LIVE_PROVIDER|SANDBOX|DEMO_ESTIMATE)`, `needs_verification BOOLEAN`, `status (proposed|approved|rejected|executing|completed|failed|stale)`, `created_at`.
27. `recovery_actions`: `id (UUID PK)`, `plan_id FK`, `action_type (rebook|reschedule|cancel|add|reallocate_cab|keep)`, `target_booking_id FK nullable`, `proposed_payload JSONB`, `cost_delta_minor BIGINT nullable`, `refund_estimate_minor BIGINT DEFAULT 0`, `policy_notes`, `sequence_order INT`.
28. `recovery_approvals`: `id (UUID PK)`, `plan_id FK`, `approver_user_id FK`, `approver_role`, `decision (approved|rejected|changes_requested)`, `notes`, `decided_at TIMESTAMPTZ`.
29. `recovery_executions`: `id (UUID PK)`, `plan_id FK`, `action_id FK`, `provider_request_id FK nullable`, `execution_status (pending|confirmed|failed|manual_required)`, `provider_confirmation_ref nullable`, `error_detail nullable`, `executed_at TIMESTAMPTZ nullable`.

### Domain 6: FINANCE & POLICIES
30. `policy_rules`: `id (UUID PK)`, `organization_id FK nullable`, `scope (platform|flight|train|cab|hotel|corporate_travel)`, `name`, `is_active BOOLEAN`.
31. `policy_versions`: `id (UUID PK)`, `policy_rule_id FK`, `version_number INT`, `effective_from TIMESTAMPTZ`, `effective_to TIMESTAMPTZ nullable`, `rules_json JSONB`, `UNIQUE(policy_rule_id, version_number)`.
32. `payment_intents`: `id (UUID PK)`, `trip_id FK`, `user_id FK`, `organization_id FK nullable`, `amount_minor BIGINT CHECK (>0)`, `currency CHAR(3)`, `purpose (initial_booking|recovery_delta|service_fee)`, `gateway_provider`, `idempotency_key UNIQUE`, `status (created|authorized|captured|failed|cancelled)`, `created_at`.
33. `payments`: `id (UUID PK)`, `payment_intent_id FK`, `gateway_payment_ref`, `amount_minor BIGINT`, `currency CHAR(3)`, `status (captured|failed|settled)`, `captured_at TIMESTAMPTZ`.
34. `refunds`: `id (UUID PK)`, `booking_id FK`, `payment_id FK nullable`, `amount_minor BIGINT`, `currency CHAR(3)`, `status (ESTIMATED_REFUND|REFUND_REQUESTED|REFUND_APPROVED|REFUND_PROCESSING|REFUND_COMPLETED|REFUND_REJECTED)`, `provider_refund_ref nullable`, `reason`, `updated_at`.
35. `financial_ledger`: `id (UUID PK)`, `trip_id FK`, `organization_id FK nullable`, `entry_type (charge|refund|cancellation_penalty|modification_fee|platform_fee|commission)`, `direction (debit|credit)`, `amount_minor BIGINT CHECK (>=0)`, `currency CHAR(3)`, `reference_table`, `reference_id UUID`, `created_at`. (Append-only).
36. `invoices`: `id (UUID PK)`, `invoice_number UNIQUE`, `trip_id FK`, `organization_id FK nullable`, `subtotal_minor BIGINT`, `tax_minor BIGINT`, `total_minor BIGINT`, `currency CHAR(3)`, `pdf_storage_key nullable`, `issued_at TIMESTAMPTZ`.

### Domain 7: OPERATIONS
37. `notifications`: `id (UUID PK)`, `user_id FK`, `trip_id FK nullable`, `channel (in_app|email|sms|push)`, `title`, `body`, `read_at TIMESTAMPTZ nullable`, `created_at`.
38. `audit_logs`: `id (UUID PK)`, `organization_id FK nullable`, `actor_user_id FK nullable`, `entity_type`, `entity_id UUID`, `action`, `metadata JSONB`, `ip_address`, `created_at`. (Append-only).
39. `support_tickets`: `id (UUID PK)`, `trip_id FK`, `disruption_id FK nullable`, `created_by_user_id FK`, `assigned_agent_id FK nullable`, `priority (low|medium|high|urgent)`, `status (open|in_progress|awaiting_provider|resolved)`, `summary`, `created_at`.
