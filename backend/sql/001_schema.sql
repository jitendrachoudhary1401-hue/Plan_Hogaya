-- ResolveTrip Travel Disruption Recovery Engine — PostgreSQL Production Schema
-- Matches 05-Backend-Schema.md with tenant isolation, auditability, and constraints.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";

CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    org_type TEXT NOT NULL DEFAULT 'Travel Management Company (TMC)',
    seat_tier TEXT NOT NULL DEFAULT '26 - 100 Triage Specialists (Tier 2)',
    hq_country TEXT NOT NULL DEFAULT 'IN',
    primary_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    auto_sync_iata BOOLEAN NOT NULL DEFAULT TRUE,
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email CITEXT NOT NULL,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('agent', 'manager', 'admin')),
    password_hash TEXT NOT NULL,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    phone TEXT,
    preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    device_label TEXT NOT NULL,
    location_label TEXT NOT NULL DEFAULT 'Unknown',
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    scope TEXT NOT NULL,
    token_prefix TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'staging', 'revoked')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_name TEXT NOT NULL,
    action_event TEXT NOT NULL,
    ip_address TEXT NOT NULL DEFAULT '127.0.0.1',
    status TEXT NOT NULL DEFAULT 'Success',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trips (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    case_code TEXT NOT NULL,
    traveler_label TEXT NOT NULL,
    traveler_role TEXT,
    traveler_tier TEXT NOT NULL DEFAULT 'Standard',
    traveler_phone TEXT,
    traveler_email TEXT,
    emergency_contact TEXT,
    policy_summary TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    display_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'archived', 'manual_review')),
    current_revision_id UUID,
    demo_scenario_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('flight', 'rail', 'hotel', 'transfer', 'activity', 'event', 'other')),
    provider_name TEXT,
    provider_reference TEXT,
    title TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('planned', 'confirmed', 'disrupted', 'cancelled', 'completed', 'replaced')),
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    timezone TEXT,
    origin_name TEXT,
    origin_code TEXT,
    destination_name TEXT,
    destination_code TEXT,
    location_lat NUMERIC,
    location_lon NUMERIC,
    estimated_price_minor BIGINT CHECK (estimated_price_minor IS NULL OR estimated_price_minor >= 0),
    currency CHAR(3),
    cancellation_policy TEXT,
    refund_terms JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_type TEXT NOT NULL DEFAULT 'manual',
    source_retrieved_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dependencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    predecessor_booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    successor_booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL CHECK (relationship_type IN ('connection', 'transfer', 'check_in', 'schedule', 'other')),
    minimum_buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (minimum_buffer_minutes >= 0),
    transfer_duration_minutes INTEGER CHECK (transfer_duration_minutes IS NULL OR transfer_duration_minutes >= 0),
    label TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (predecessor_booking_id <> successor_booking_id),
    UNIQUE (trip_id, predecessor_booking_id, successor_booking_id, relationship_type)
);

CREATE TABLE IF NOT EXISTS disruptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
    type TEXT NOT NULL CHECK (type IN ('delay', 'cancellation', 'missed_connection', 'hotel_cancelled', 'activity_cancelled', 'transfer_failure', 'weather', 'traveler_change', 'other')),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical', 'unknown')),
    status TEXT NOT NULL CHECK (status IN ('open', 'analyzed', 'resolved', 'dismissed', 'manual_review')),
    occurred_at TIMESTAMPTZ,
    estimated_delay_minutes INTEGER CHECK (estimated_delay_minutes IS NULL OR estimated_delay_minutes >= 0),
    description TEXT NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'agent',
    confidence NUMERIC(4,3) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    source_retrieved_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS impact_findings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    disruption_id UUID NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    impact_type TEXT NOT NULL CHECK (impact_type IN ('direct', 'downstream', 'at_risk', 'unknown', 'safe')),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical', 'unknown')),
    reason TEXT NOT NULL,
    dependency_path JSONB NOT NULL DEFAULT '[]'::jsonb,
    evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    analysis_revision INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alternative_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID REFERENCES trips(id) ON DELETE CASCADE,
    scenario_key TEXT,
    kind TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    title TEXT NOT NULL,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    origin_code TEXT,
    destination_code TEXT,
    price_minor BIGINT CHECK (price_minor IS NULL OR price_minor >= 0),
    currency CHAR(3),
    availability_status TEXT NOT NULL CHECK (availability_status IN ('available', 'estimated', 'unknown', 'unavailable')),
    policy_summary TEXT,
    source_type TEXT NOT NULL DEFAULT 'demo',
    source_retrieved_at TIMESTAMPTZ,
    confidence NUMERIC(4,3) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS itinerary_revisions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    revision_number INTEGER NOT NULL,
    parent_revision_id UUID,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (trip_id, revision_number)
);

CREATE TABLE IF NOT EXISTS revision_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    revision_id UUID NOT NULL REFERENCES itinerary_revisions(id) ON DELETE CASCADE,
    booking_id UUID,
    snapshot JSONB NOT NULL,
    change_type TEXT NOT NULL CHECK (change_type IN ('initial', 'kept', 'modified', 'replaced', 'cancelled', 'added'))
);

CREATE TABLE IF NOT EXISTS recovery_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    disruption_id UUID NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
    based_on_revision_id UUID REFERENCES itinerary_revisions(id) ON DELETE SET NULL,
    rank INTEGER NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    estimated_extra_cost_minor BIGINT,
    currency CHAR(3),
    estimated_delay_minutes INTEGER,
    convenience_score NUMERIC(4,3),
    affected_booking_count INTEGER NOT NULL DEFAULT 0,
    policy_impact TEXT,
    score_components JSONB NOT NULL DEFAULT '{}'::jsonb,
    assumptions JSONB NOT NULL DEFAULT '[]'::jsonb,
    needs_verification BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL CHECK (status IN ('proposed', 'selected', 'rejected', 'stale', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recovery_option_changes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recovery_option_id UUID NOT NULL REFERENCES recovery_options(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK (action IN ('replace', 'reschedule', 'cancel', 'add', 'keep')),
    original_booking_id UUID,
    alternative_inventory_id UUID REFERENCES alternative_inventory(id) ON DELETE SET NULL,
    proposed_booking JSONB NOT NULL DEFAULT '{}'::jsonb,
    cost_delta_minor BIGINT,
    refund_estimate_minor BIGINT,
    currency CHAR(3),
    reason TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS decisions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    disruption_id UUID NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
    recovery_option_id UUID NOT NULL REFERENCES recovery_options(id) ON DELETE CASCADE,
    resulting_revision_id UUID NOT NULL REFERENCES itinerary_revisions(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    traveler_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    idempotency_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (trip_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS demo_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    work_email TEXT NOT NULL,
    company_name TEXT NOT NULL,
    primary_role TEXT NOT NULL,
    gds_systems JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_trips_tenant_status_start ON trips(tenant_id, status, start_date);
CREATE INDEX IF NOT EXISTS idx_bookings_trip_starts ON bookings(trip_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_provider_ref ON bookings(provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_deps_trip_pred ON dependencies(trip_id, predecessor_booking_id);
CREATE INDEX IF NOT EXISTS idx_deps_trip_succ ON dependencies(trip_id, successor_booking_id);
CREATE INDEX IF NOT EXISTS idx_disruptions_trip_status ON disruptions(trip_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_findings_disruption_sev ON impact_findings(disruption_id, severity);
CREATE INDEX IF NOT EXISTS idx_recovery_options_disruption_rank ON recovery_options(disruption_id, rank);
