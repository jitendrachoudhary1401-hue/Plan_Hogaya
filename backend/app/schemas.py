from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)
    device_label: Optional[str] = "ResolveTrip Web Console"


class SignupRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    organization_name: str = Field(min_length=2, max_length=160)
    primary_timezone: str = "Asia/Kolkata"
    password: str = Field(min_length=8)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    new_password: str = Field(min_length=8)


class VerifyEmailRequest(BaseModel):
    email: EmailStr


class PreferencesUpdate(BaseModel):
    currency: Optional[str] = None
    time_format: Optional[str] = None
    sms_alerts: Optional[bool] = None
    slack_webhook: Optional[bool] = None
    digest_emails: Optional[bool] = None


class OrgWeights(BaseModel):
    cost: int = Field(ge=0, le=100, default=35)
    arrival_time: int = Field(ge=0, le=100, default=45)
    minimal_connections: int = Field(ge=0, le=100, default=60)
    comfort_parity: int = Field(ge=0, le=100, default=50)


class OrgUpdateRequest(BaseModel):
    name: Optional[str] = None
    org_type: Optional[str] = None
    seat_tier: Optional[str] = None
    hq_country: Optional[str] = None
    primary_timezone: Optional[str] = None
    auto_sync_iata: Optional[bool] = None
    weights: Optional[OrgWeights] = None


class InviteAgentRequest(BaseModel):
    display_name: str = Field(min_length=2)
    email: EmailStr
    role: Literal["agent", "manager", "admin"] = "agent"


class ApiTokenCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    scope: str = Field(min_length=2, max_length=120)


class BookingCreate(BaseModel):
    kind: Literal["flight", "rail", "hotel", "transfer", "activity", "event", "other"]
    provider_name: Optional[str] = None
    provider_reference: Optional[str] = None
    title: str = Field(min_length=2, max_length=200)
    status: Literal["planned", "confirmed", "disrupted", "cancelled", "completed", "replaced"] = "confirmed"
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    timezone: Optional[str] = "Asia/Kolkata"
    origin_name: Optional[str] = None
    origin_code: Optional[str] = None
    destination_name: Optional[str] = None
    destination_code: Optional[str] = None
    estimated_price_minor: Optional[int] = Field(default=None, ge=0)
    currency: Optional[str] = "INR"
    cancellation_policy: Optional[str] = None
    refund_terms: Dict[str, Any] = Field(default_factory=dict)
    source_type: str = "manual"
    metadata: Dict[str, Any] = Field(default_factory=dict)


class BookingUpdate(BaseModel):
    title: Optional[str] = None
    status: Optional[Literal["planned", "confirmed", "disrupted", "cancelled", "completed", "replaced"]] = None
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    timezone: Optional[str] = None
    origin_name: Optional[str] = None
    origin_code: Optional[str] = None
    destination_name: Optional[str] = None
    destination_code: Optional[str] = None
    estimated_price_minor: Optional[int] = Field(default=None, ge=0)
    currency: Optional[str] = None
    cancellation_policy: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class TripCreate(BaseModel):
    case_code: Optional[str] = None
    traveler_label: str = Field(min_length=2, max_length=120)
    traveler_role: Optional[str] = None
    traveler_tier: str = "Standard"
    traveler_phone: Optional[str] = None
    traveler_email: Optional[str] = None
    emergency_contact: Optional[str] = None
    policy_summary: Optional[str] = None
    start_date: date
    end_date: date
    display_timezone: str = "Asia/Kolkata"
    currency: str = Field(default="INR", min_length=3, max_length=3)
    bookings: List[BookingCreate] = Field(default_factory=list)


class DependencyCreate(BaseModel):
    predecessor_booking_id: str
    successor_booking_id: str
    relationship_type: Literal["connection", "transfer", "check_in", "schedule", "other"] = "transfer"
    minimum_buffer_minutes: int = Field(default=15, ge=0, le=1440)
    transfer_duration_minutes: Optional[int] = Field(default=None, ge=0, le=1440)
    label: str = Field(min_length=2, max_length=240)


class DisruptionCreate(BaseModel):
    booking_id: Optional[str] = None
    type: Literal[
        "delay",
        "cancellation",
        "missed_connection",
        "hotel_cancelled",
        "activity_cancelled",
        "transfer_failure",
        "weather",
        "traveler_change",
        "other",
    ]
    severity: Literal["low", "medium", "high", "critical", "unknown"] = "high"
    occurred_at: Optional[datetime] = None
    estimated_delay_minutes: Optional[int] = Field(default=None, ge=0, le=10080)
    description: str = Field(min_length=3, max_length=500)
    source_type: str = "agent"
    confidence: Optional[float] = Field(default=0.9, ge=0.0, le=1.0)


class RecoveryOptionsGenerateRequest(BaseModel):
    disruption_id: str
    max_extra_cost_minor: Optional[int] = Field(default=None, ge=0)
    avoid_cancellations: bool = False
    sort_by: Literal["recommended", "cost", "speed", "least_change"] = "recommended"


class DecisionApplyRequest(BaseModel):
    disruption_id: str
    recovery_option_id: str
    traveler_acknowledged: bool = False
    notes: Optional[str] = None
    idempotency_key: Optional[str] = None


class ManualReviewRequest(BaseModel):
    disruption_id: Optional[str] = None
    reason: str = Field(min_length=3, max_length=500)


class FareEstimateRequest(BaseModel):
    mode: Literal[
        "auto_rickshaw",
        "black_yellow_taxi",
        "BEST_non_ac",
        "BEST_ac",
        "mumbai_metro_line_1",
        "navi_mumbai_metro_line_1",
        "nmmt_bus",
        "mumbai_suburban_train",
        "app_cab",
    ]
    distance_km: Optional[float] = Field(default=None, ge=0.1, le=200.0)
    origin_station: Optional[str] = None
    destination_station: Optional[str] = None


class PublicDemoRequestCreate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    full_name: str = Field(min_length=2, max_length=120)
    work_email: EmailStr
    company_name: str = Field(min_length=2, max_length=160)
    primary_role: str = Field(min_length=2, max_length=120)
    gds_systems: List[str] = Field(default_factory=list)
    notes: Optional[str] = None
