from datetime import date
from typing import Literal, Optional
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
