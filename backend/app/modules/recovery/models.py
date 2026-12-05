import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import BigInteger, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, JSON_COL


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Disruption(Base):
    __tablename__ = "disruptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    affected_item_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("itinerary_items.id", ondelete="SET NULL"), nullable=True
    )
    disruption_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # delay | cancellation | missed_connection | weather | supplier_failure | traveler_request
    severity: Mapped[str] = mapped_column(
        String(24), default="high"
    )  # low | medium | high | critical | unknown
    delay_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_provenance: Mapped[str] = mapped_column(
        String(32), default="SIMULATED_EVENT"
    )  # LIVE_PROVIDER | SIMULATED_EVENT | AGENT_REPORTED
    confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), default="assessed"
    )  # open | assessed | plan_proposed | approved | executing | resolved | manual_review
    description: Mapped[str] = mapped_column(Text, nullable=False)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    impacts: Mapped[List["ImpactAssessment"]] = relationship(
        back_populates="disruption", cascade="all, delete-orphan"
    )
    plans: Mapped[List["RecoveryPlan"]] = relationship(
        back_populates="disruption", cascade="all, delete-orphan", order_by="RecoveryPlan.rank"
    )


class ImpactAssessment(Base):
    __tablename__ = "impact_assessments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    disruption_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("disruptions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    itinerary_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_items.id", ondelete="CASCADE"), nullable=False
    )
    classification: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # DIRECT | DOWNSTREAM | AT_RISK | SAFE | NEEDS_VERIFICATION | RECOVERY_PENDING | MODIFIED
    severity: Mapped[str] = mapped_column(String(24), default="medium")
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    dependency_path: Mapped[List[str]] = mapped_column(JSON_COL, default=list)
    timing_evidence: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    disruption: Mapped["Disruption"] = relationship(back_populates="impacts")


class RecoveryPlan(Base):
    __tablename__ = "recovery_plans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    disruption_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("disruptions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    based_on_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    rank: Mapped[int] = mapped_column(Integer, default=1)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    additional_cost_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    estimated_refund_minor: Mapped[int] = mapped_column(BigInteger, default=0)
    net_delta_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    arrival_delay_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    modification_count: Mapped[int] = mapped_column(Integer, default=1)
    score_breakdown: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    provenance: Mapped[str] = mapped_column(String(32), default="SANDBOX")
    needs_verification: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(
        String(32), default="proposed"
    )  # proposed | approved | rejected | executing | completed | failed | stale
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    disruption: Mapped["Disruption"] = relationship(back_populates="plans")
    actions: Mapped[List["RecoveryAction"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan", order_by="RecoveryAction.sequence_order"
    )
    approvals: Mapped[List["RecoveryApproval"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan"
    )
    executions: Mapped[List["RecoveryExecution"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan"
    )


class RecoveryAction(Base):
    __tablename__ = "recovery_actions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    action_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # rebook | reschedule | cancel | add | reallocate_cab | keep
    target_booking_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    target_item_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    proposed_payload: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    cost_delta_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    refund_estimate_minor: Mapped[int] = mapped_column(BigInteger, default=0)
    policy_notes: Mapped[str] = mapped_column(Text, default="")
    sequence_order: Mapped[int] = mapped_column(Integer, default=1)

    plan: Mapped["RecoveryPlan"] = relationship(back_populates="actions")


class RecoveryApproval(Base):
    __tablename__ = "recovery_approvals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    approver_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    approver_role: Mapped[str] = mapped_column(String(64), default="traveler")
    decision: Mapped[str] = mapped_column(String(32), nullable=False)  # approved | rejected | changes_requested
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    decided_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    plan: Mapped["RecoveryPlan"] = relationship(back_populates="approvals")


class RecoveryExecution(Base):
    __tablename__ = "recovery_executions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    plan_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    action_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_actions.id", ondelete="CASCADE"), nullable=False
    )
    provider_request_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    execution_status: Mapped[str] = mapped_column(
        String(32), default="pending"
    )  # pending | confirmed | failed | manual_required
    provider_confirmation_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    error_detail: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    executed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    plan: Mapped["RecoveryPlan"] = relationship(back_populates="executions")
