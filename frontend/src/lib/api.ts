const TOKEN_KEY = 'plan_hogaya_token';

export function resolveApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || '').trim();
  if (!raw) return '/api/v1';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned.endsWith('/api/v1') ? cleaned : `${cleaned}/api/v1`;
}

export const API_URL = resolveApiBaseUrl();

export async function getHealth(): Promise<{ status: string; service?: string; environment?: string }> {
  const response = await fetch(`${API_URL}/health`);
  if (!response.ok) {
    throw new Error('Backend connection failed');
  }
  return response.json();
}

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;

  constructor(status: number, code: string, message: string, requestId?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const baseUrl = resolveApiBaseUrl();
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = res.statusText || 'Request failed';
    let requestId: string | undefined;
    try {
      const payload = await res.json();
      if (payload?.error) {
        code = payload.error.code || code;
        message = payload.error.message || message;
        requestId = payload.error.request_id;
      }
    } catch {
      // ignore non-json responses
    }
    throw new ApiError(res.status, code, message, requestId);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export interface SearchOffer {
  offer_id: string;
  category: 'flight' | 'train' | 'cab' | 'hotel' | 'bus' | 'activity';
  provider_code: string;
  provider_name: string;
  provenance: string;
  title: string;
  subtitle: string;
  carrier_name: string;
  carrier_code: string;
  service_number: string;
  origin_name: string;
  origin_code: string;
  destination_name: string;
  destination_code: string;
  departure_utc: string;
  arrival_utc: string;
  local_timezone: string;
  duration_minutes: number;
  stops: number;
  refundable: boolean;
  reliability_score: number;
  fare_breakdown: {
    base_minor: number;
    taxes_minor: number;
    service_fee_minor: number;
    total_minor: number;
    currency: string;
  };
  cancellation_policy: {
    refundable: boolean;
    summary: string;
    free_change_window_hours: number;
  };
  details: Record<string, unknown>;
}

export interface ItineraryItemDTO {
  id: string;
  trip_id: string;
  booking_id?: string | null;
  item_type: 'flight' | 'train' | 'cab' | 'hotel' | 'bus' | 'activity' | 'custom';
  title: string;
  sequence_order: number;
  scheduled_start_utc?: string | null;
  scheduled_end_utc?: string | null;
  actual_start_utc?: string | null;
  actual_end_utc?: string | null;
  local_timezone?: string | null;
  location_name?: string | null;
  location_code?: string | null;
  dependency_status: string;
  data_provenance: string;
  metadata: Record<string, unknown>;
}

export interface DependencyEdgeDTO {
  id: string;
  predecessor_item_id: string;
  successor_item_id: string;
  dependency_type: string;
  required_buffer_minutes: number;
  estimated_transit_minutes: number | null;
  available_minutes: number | null;
  net_buffer_minutes: number | null;
  status: 'healthy' | 'tight' | 'infeasible' | 'unknown';
  notes?: string | null;
  warning?: string | null;
}

export interface TripGraphDTO {
  trip_id: string;
  journey_health: 'HEALTHY' | 'WATCH' | 'AT_RISK' | 'DISRUPTED' | 'NEEDS_VERIFICATION';
  items: ItineraryItemDTO[];
  edges: DependencyEdgeDTO[];
  warnings: string[];
  missing_data_flags: Array<{ item_id: string; title: string; missing_fields: string[]; status: string }>;
  revisions_count: number;
}

export interface BookingDTO {
  id: string;
  trip_id: string;
  booking_kind: string;
  provider_reference: string;
  status: string;
  total_amount_minor: number;
  currency: string;
  cancellation_policy_snapshot: { refundable?: boolean; summary?: string };
  provenance: string;
  confirmed_at?: string | null;
  details: Record<string, unknown>;
}

export interface RecoveryPlanDTO {
  id: string;
  disruption_id: string;
  trip_id: string;
  rank: number;
  title: string;
  summary: string;
  additional_cost_minor: number | null;
  estimated_refund_minor: number;
  net_delta_minor: number | null;
  currency: string;
  arrival_delay_minutes: number | null;
  modification_count: number;
  score_breakdown: {
    time_saved_minutes?: number;
    cost_efficiency?: number;
    convenience?: number;
    reliability?: number;
    weighted_score?: number;
    why_recommended?: string;
  };
  provenance: string;
  needs_verification: boolean;
  status: string;
  actions: Array<{
    id: string;
    action_type: string;
    target_booking_id?: string | null;
    target_item_id?: string | null;
    proposed_payload: Record<string, unknown>;
    cost_delta_minor: number | null;
    refund_estimate_minor: number;
    policy_notes: string;
    sequence_order: number;
  }>;
  approvals: Array<{
    id: string;
    approver_role: string;
    decision: string;
    notes?: string | null;
    decided_at: string;
  }>;
  executions: Array<{
    id: string;
    action_id: string;
    execution_status: string;
    provider_confirmation_ref?: string | null;
    error_detail?: string | null;
    executed_at?: string | null;
  }>;
}

export interface DisruptionDTO {
  id: string;
  trip_id: string;
  affected_item_id?: string | null;
  affected_item_title?: string | null;
  disruption_type: string;
  severity: string;
  delay_minutes?: number | null;
  source_provenance: string;
  status: string;
  description: string;
  detected_at: string;
  impacts: Array<{
    id: string;
    itinerary_item_id: string;
    item_title: string;
    item_type: string;
    classification: string;
    severity: string;
    reason: string;
    dependency_path: string[];
  }>;
  plans: RecoveryPlanDTO[];
}
