from datetime import datetime
from typing import Any, Dict, Literal, Optional
from pydantic import BaseModel, Field


class BookingCreateRequest(BaseModel):
    booking_kind: Literal["flight", "train", "cab", "hotel", "bus", "activity"]
    provider_code: Optional[str] = None
    title: str = Field(min_length=2, max_length=200)
    total_amount_minor: int = Field(gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    provenance: Literal["LIVE_PROVIDER", "SANDBOX", "DEMO_ESTIMATE"] = "SANDBOX"
    departure_utc: datetime
    arrival_utc: datetime
    local_timezone: str = Field(default="Asia/Kolkata", max_length=64)
    origin_name: str = Field(default="Delhi", max_length=160)
    origin_code: str = Field(default="DEL", max_length=16)
    destination_name: str = Field(default="Mumbai", max_length=160)
    destination_code: str = Field(default="BOM", max_length=16)
    cancellation_policy_snapshot: Dict[str, Any] = Field(default_factory=dict)
    details: Dict[str, Any] = Field(default_factory=dict)
    connect_from_item_id: Optional[str] = None
    required_buffer_minutes: int = Field(default=30, ge=0, le=1440)
    estimated_transit_minutes: int = Field(default=15, ge=0, le=720)
    idempotency_key: Optional[str] = None
    auto_capture_payment: bool = True


class CabReallocationCheckRequest(BaseModel):
    booking_id: str
    delayed_arrival_utc: datetime
