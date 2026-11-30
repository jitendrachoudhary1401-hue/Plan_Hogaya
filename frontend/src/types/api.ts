export interface Tenant {
  id: string;
  name: string;
  org_type: string;
  seat_tier: string;
  hq_country: string;
  primary_timezone: string;
  auto_sync_iata: boolean;
  settings: {
    weights?: {
      cost: number;
      arrival_time: number;
      minimal_connections: number;
      comfort_parity: number;
    };
  };
}

export interface User {
  id: string;
  tenant_id: string;
  email: string;
  display_name: string;
  role: 'agent' | 'manager' | 'admin';
  email_verified: boolean;
  phone?: string | null;
  preferences: {
    currency?: string;
    time_format?: string;
    sms_alerts?: boolean;
    slack_webhook?: boolean;
    digest_emails?: boolean;
  };
  tenant: Tenant;
}

export interface TripSummary {
  id: string;
  case_code: string;
  traveler_label: string;
  traveler_role?: string | null;
  traveler_tier: string;
  start_date: string;
  end_date: string;
  display_timezone: string;
  currency: string;
  status: string;
  demo_scenario_key?: string | null;
  booking_count: number;
  warning_count: number;
  latest_disruption?: {
    id: string;
    type: string;
    severity: string;
    status: string;
    estimated_delay_minutes?: number | null;
    description: string;
  } | null;
}

export interface Booking {
  id: string;
  trip_id: string;
  kind: 'flight' | 'rail' | 'hotel' | 'transfer' | 'activity' | 'event' | 'other';
  provider_name?: string | null;
  provider_reference?: string | null;
  title: string;
  status: string;
  starts_at?: string | null;
  ends_at?: string | null;
  timezone?: string | null;
  origin_name?: string | null;
  origin_code?: string | null;
  destination_name?: string | null;
  destination_code?: string | null;
  estimated_price_minor?: number | null;
  currency?: string | null;
  cancellation_policy?: string | null;
  source_type: string;
  source_retrieved_at?: string | null;
  metadata: Record<string, unknown>;
}

export interface DependencyEdge {
  id: string;
  predecessor_booking_id: string;
  successor_booking_id: string;
  relationship_type: 'connection' | 'transfer' | 'check_in' | 'schedule' | 'other';
  minimum_buffer_minutes: number;
  transfer_duration_minutes?: number | null;
  label: string;
}

export interface ScheduleWarning {
  dependency_id: string;
  severity: string;
  title: string;
  reason: string;
}

export interface ImpactFinding {
  id: string;
  booking_id: string;
  impact_type: 'direct' | 'downstream' | 'at_risk' | 'unknown' | 'safe';
  severity: 'low' | 'medium' | 'high' | 'critical' | 'unknown';
  reason: string;
  dependency_path: Array<{
    booking_id: string;
    title: string;
    edge_label: string;
    relationship_type?: string;
  }>;
  evidence: Record<string, unknown>;
}

export interface RecoveryOptionChange {
  id: string;
  action: string;
  original_booking_id?: string | null;
  alternative_inventory_id?: string | null;
  proposed_booking: Record<string, unknown>;
  cost_delta_minor?: number | null;
  refund_estimate_minor?: number | null;
  currency?: string | null;
  reason: string;
}

export interface RecoveryOption {
  id: string;
  trip_id: string;
  disruption_id: string;
  based_on_revision_id?: string | null;
  rank: number;
  title: string;
  summary: string;
  estimated_extra_cost_minor?: number | null;
  currency?: string | null;
  estimated_delay_minutes?: number | null;
  convenience_score?: number | null;
  affected_booking_count: number;
  policy_impact?: string | null;
  score_components: {
    composite_score?: number;
    cost?: number;
    time?: number;
    itineraryChange?: number;
    convenience?: number;
  };
  assumptions: string[];
  needs_verification: boolean;
  status: string;
  created_at: string;
  changes: RecoveryOptionChange[];
}

export interface Disruption {
  id: string;
  booking_id?: string | null;
  type: string;
  severity: string;
  status: string;
  occurred_at?: string | null;
  estimated_delay_minutes?: number | null;
  description: string;
  source_type: string;
  confidence?: number | null;
  source_retrieved_at?: string | null;
  created_at: string;
  findings: ImpactFinding[];
  recovery_options: RecoveryOption[];
}

export interface ItineraryRevision {
  id: string;
  revision_number: number;
  parent_revision_id?: string | null;
  reason: string;
  created_at: string;
  bookings: Array<{
    booking_id?: string | null;
    change_type: string;
    snapshot: Record<string, unknown>;
  }>;
}

export interface DecisionRecord {
  id: string;
  disruption_id: string;
  recovery_option_id: string;
  resulting_revision_id: string;
  actor_user_id?: string | null;
  traveler_acknowledged: boolean;
  notes?: string | null;
  created_at: string;
}

export interface TripDetail {
  trip: {
    id: string;
    case_code: string;
    traveler_label: string;
    traveler_role?: string | null;
    traveler_tier: string;
    traveler_phone?: string | null;
    traveler_email?: string | null;
    emergency_contact?: string | null;
    policy_summary?: string | null;
    start_date: string;
    end_date: string;
    display_timezone: string;
    currency: string;
    status: string;
    current_revision_id?: string | null;
    demo_scenario_key?: string | null;
  };
  bookings: Booking[];
  dependencies: DependencyEdge[];
  warnings: ScheduleWarning[];
  disruptions: Disruption[];
  revisions: ItineraryRevision[];
  decisions: DecisionRecord[];
}

export interface FareEstimateResult {
  mode: string;
  area: string;
  currency: string;
  estimated_min_inr: number | null;
  estimated_max_inr: number | null;
  formula_estimate_inr: number | null;
  confidence: string;
  is_fixed_tariff: boolean;
  valid_from?: string | null;
  source_url?: string | null;
  caveats: string[];
}
