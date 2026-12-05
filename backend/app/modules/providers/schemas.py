from datetime import date
from typing import Literal, Optional
from pydantic import BaseModel, Field


class SearchOffersRequest(BaseModel):
    origin: str = Field(default="Delhi", min_length=2, max_length=80)
    destination: str = Field(default="Mumbai", min_length=2, max_length=80)
    travel_date: date = Field(default_factory=lambda: date(2026, 12, 10))
    return_date: Optional[date] = None
    guests: int = Field(default=1, ge=1, le=9)
    cabin_or_class: Optional[str] = None
    refundable_only: bool = False
    max_price_minor: Optional[int] = Field(default=None, ge=0)
    sort_by: Literal["recommended", "price_asc", "duration_asc", "reliability_desc"] = "recommended"
