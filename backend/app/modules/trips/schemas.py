from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator


class TripCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    organization_id: Optional[str] = None
    trip_mode: Literal["b2c", "agency", "corporate"] = "b2c"
    origin_city: Optional[str] = Field(default=None, max_length=120)
    destination_city: Optional[str] = Field(default=None, max_length=120)
    start_date: date
    end_date: date
    primary_timezone: str = Field(default="Asia/Kolkata", min_length=2, max_length=64)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    primary_traveler_name: Optional[str] = Field(default=None, min_length=2, max_length=120)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        if self.organization_id is None and self.trip_mode != "b2c":
            raise ValueError("organization_id is required when trip_mode is agency or corporate.")
        return self


class ItineraryItemCreateRequest(BaseModel):
    item_type: Literal["flight", "train", "cab", "hotel", "bus", "activity", "custom"]
    title: str = Field(min_length=2, max_length=200)
    sequence_order: Optional[int] = Field(default=None, ge=1)
    scheduled_start_utc: Optional[datetime] = None
    scheduled_end_utc: Optional[datetime] = None
    local_timezone: Optional[str] = Field(default="Asia/Kolkata", max_length=64)
    location_name: Optional[str] = Field(default=None, max_length=160)
    location_code: Optional[str] = Field(default=None, max_length=16)
    data_provenance: Literal["LIVE_PROVIDER", "SANDBOX", "DEMO_ESTIMATE", "MANUAL"] = "MANUAL"
    metadata: Dict[str, Any] = Field(default_factory=dict)
    connect_from_item_id: Optional[str] = None
    dependency_type: Literal["transfer", "connection", "check_in", "schedule"] = "connection"
    required_buffer_minutes: int = Field(default=30, ge=0, le=1440)
    estimated_transit_minutes: int = Field(default=15, ge=0, le=720)


class ItineraryItemUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    scheduled_start_utc: Optional[datetime] = None
    scheduled_end_utc: Optional[datetime] = None
    local_timezone: Optional[str] = Field(default=None, max_length=64)
    location_name: Optional[str] = Field(default=None, max_length=160)
    location_code: Optional[str] = Field(default=None, max_length=16)
    sequence_order: Optional[int] = Field(default=None, ge=1)


class DependencyCreateRequest(BaseModel):
    predecessor_item_id: str
    successor_item_id: str
    dependency_type: Literal["transfer", "connection", "check_in", "schedule"] = "connection"
    required_buffer_minutes: int = Field(default=30, ge=0, le=1440)
    estimated_transit_minutes: Optional[int] = Field(default=15, ge=0, le=720)
    notes: Optional[str] = Field(default=None, max_length=300)


class DemoTripSeedRequest(BaseModel):
    organization_id: Optional[str] = None
    scenario: Literal["delhi_mumbai_pune", "bengaluru_hyderabad_executive"] = "delhi_mumbai_pune"
    with_disruption: bool = False
