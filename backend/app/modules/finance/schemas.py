from typing import Any, Dict, Literal, Optional
from pydantic import BaseModel, Field


class PolicyEvaluateRequest(BaseModel):
    booking_id: str
    action: Literal["cancel", "modify"] = "cancel"


class PaymentIntentCreateRequest(BaseModel):
    trip_id: str
    amount_minor: int = Field(gt=0)
    currency: str = Field(default="INR", min_length=3, max_length=3)
    purpose: Literal["initial_booking", "recovery_delta", "service_fee"] = "initial_booking"
    idempotency_key: str = Field(min_length=4, max_length=128)
    capture_immediately: bool = True


class RefundCreateRequest(BaseModel):
    reason: str = Field(default="Traveler cancellation request", min_length=3, max_length=300)


class CorporatePolicyCreateRequest(BaseModel):
    organization_id: str
    name: str = Field(min_length=2, max_length=160)
    scope: Literal["platform", "flight", "train", "cab", "hotel", "corporate_travel"] = "corporate_travel"
    rules_json: Dict[str, Any] = Field(default_factory=dict)
