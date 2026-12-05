from typing import Literal, Optional
from pydantic import BaseModel, Field


class DisruptionCreateRequest(BaseModel):
    affected_item_id: Optional[str] = None
    disruption_type: Literal[
        "delay",
        "cancellation",
        "missed_connection",
        "weather",
        "supplier_failure",
        "traveler_request",
    ] = "delay"
    severity: Literal["low", "medium", "high", "critical", "unknown"] = "high"
    delay_minutes: Optional[int] = Field(default=135, ge=0, le=2880)
    source_provenance: Literal["LIVE_PROVIDER", "SIMULATED_EVENT", "AGENT_REPORTED"] = "SIMULATED_EVENT"
    description: str = Field(min_length=5, max_length=500)


class RecoveryApprovalRequest(BaseModel):
    decision: Literal["approved", "rejected", "changes_requested"] = "approved"
    notes: Optional[str] = Field(default=None, max_length=400)


class RecoveryExecuteRequest(BaseModel):
    simulate_provider_failure: bool = False
