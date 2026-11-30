import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


JSON_COL = JSON().with_variant(JSONB(), "postgresql")


class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    org_type: Mapped[str] = mapped_column(Text, default="Travel Management Company (TMC)")
    seat_tier: Mapped[str] = mapped_column(Text, default="26 - 100 Triage Specialists (Tier 2)")
    hq_country: Mapped[str] = mapped_column(Text, default="IN")
    primary_timezone: Mapped[str] = mapped_column(Text, default="Asia/Kolkata")
    auto_sync_iata: Mapped[bool] = mapped_column(Boolean, default=True)
    settings: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("tenant_id", "email", name="uq_users_tenant_email"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"))
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="agent")  # agent | manager | admin
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    phone: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferences: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class UserSession(Base):
    __tablename__ = "user_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"))
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"))
    device_label: Mapped[str] = mapped_column(Text, default="Web Browser Console")
    location_label: Mapped[str] = mapped_column(Text, default="Mumbai, IN")
    is_revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    last_active_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ApiToken(Base):
    __tablename__ = "api_tokens"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(Text, nullable=False)
    scope: Mapped[str] = mapped_column(Text, nullable=False)
    token_prefix: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="active")  # active | staging | revoked
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"))
    actor_name: Mapped[str] = mapped_column(Text, nullable=False)
    action_event: Mapped[str] = mapped_column(Text, nullable=False)
    ip_address: Mapped[str] = mapped_column(Text, default="127.0.0.1")
    status: Mapped[str] = mapped_column(Text, default="Success")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Trip(Base):
    __tablename__ = "trips"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    case_code: Mapped[str] = mapped_column(String(32), nullable=False)
    traveler_label: Mapped[str] = mapped_column(Text, nullable=False)
    traveler_role: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    traveler_tier: Mapped[str] = mapped_column(Text, default="Standard")
    traveler_phone: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    traveler_email: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    emergency_contact: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    policy_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    display_timezone: Mapped[str] = mapped_column(Text, default="Asia/Kolkata")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    status: Mapped[str] = mapped_column(String(32), default="active")
    current_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    demo_scenario_key: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    bookings: Mapped[List["Booking"]] = relationship(back_populates="trip", cascade="all, delete-orphan")
    dependencies: Mapped[List["Dependency"]] = relationship(back_populates="trip", cascade="all, delete-orphan")
    disruptions: Mapped[List["Disruption"]] = relationship(back_populates="trip", cascade="all, delete-orphan")


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)
    provider_name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    provider_reference: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="confirmed")
    starts_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    timezone: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    origin_name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    origin_code: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    destination_name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    destination_code: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location_lat: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    location_lon: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    estimated_price_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[Optional[str]] = mapped_column(String(3), nullable=True)
    cancellation_policy: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    refund_terms: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    source_type: Mapped[str] = mapped_column(Text, default="demo")
    source_retrieved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column("metadata", JSON_COL, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    trip: Mapped["Trip"] = relationship(back_populates="bookings")


class Dependency(Base):
    __tablename__ = "dependencies"
    __table_args__ = (
        UniqueConstraint(
            "trip_id",
            "predecessor_booking_id",
            "successor_booking_id",
            "relationship_type",
            name="uq_dependency_edge",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    predecessor_booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False
    )
    successor_booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False
    )
    relationship_type: Mapped[str] = mapped_column(String(32), nullable=False)
    minimum_buffer_minutes: Mapped[int] = mapped_column(Integer, default=0)
    transfer_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    label: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    trip: Mapped["Trip"] = relationship(back_populates="dependencies")


class Disruption(Base):
    __tablename__ = "disruptions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    booking_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True
    )
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), default="medium")
    status: Mapped[str] = mapped_column(String(32), default="analyzed")
    occurred_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    estimated_delay_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(Text, default="agent")
    confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    source_retrieved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    trip: Mapped["Trip"] = relationship(back_populates="disruptions")
    findings: Mapped[List["ImpactFinding"]] = relationship(
        back_populates="disruption", cascade="all, delete-orphan"
    )


class ImpactFinding(Base):
    __tablename__ = "impact_findings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    disruption_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("disruptions.id", ondelete="CASCADE"), index=True
    )
    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False
    )
    impact_type: Mapped[str] = mapped_column(String(32), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    dependency_path: Mapped[List[Dict[str, Any]]] = mapped_column(JSON_COL, default=list)
    evidence: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    analysis_revision: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    disruption: Mapped["Disruption"] = relationship(back_populates="findings")


class AlternativeInventory(Base):
    __tablename__ = "alternative_inventory"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=True
    )
    scenario_key: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)
    provider_name: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    starts_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    origin_code: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    destination_code: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[Optional[str]] = mapped_column(String(3), nullable=True)
    availability_status: Mapped[str] = mapped_column(String(32), default="estimated")
    policy_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    source_type: Mapped[str] = mapped_column(Text, default="demo")
    source_retrieved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    metadata_json: Mapped[Dict[str, Any]] = mapped_column("metadata", JSON_COL, default=dict)


class ItineraryRevision(Base):
    __tablename__ = "itinerary_revisions"
    __table_args__ = (UniqueConstraint("trip_id", "revision_number", name="uq_trip_revision_num"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)
    parent_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    created_by: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    snapshots: Mapped[List["RevisionBooking"]] = relationship(
        back_populates="revision", cascade="all, delete-orphan"
    )


class RevisionBooking(Base):
    __tablename__ = "revision_bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    revision_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_revisions.id", ondelete="CASCADE"), index=True
    )
    booking_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    snapshot: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, nullable=False)
    change_type: Mapped[str] = mapped_column(String(32), default="initial")

    revision: Mapped["ItineraryRevision"] = relationship(back_populates="snapshots")


class RecoveryOption(Base):
    __tablename__ = "recovery_options"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    disruption_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("disruptions.id", ondelete="CASCADE"), index=True
    )
    based_on_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    rank: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_extra_cost_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[Optional[str]] = mapped_column(String(3), nullable=True)
    estimated_delay_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    convenience_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    affected_booking_count: Mapped[int] = mapped_column(Integer, default=0)
    policy_impact: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    score_components: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    assumptions: Mapped[List[str]] = mapped_column(JSON_COL, default=list)
    needs_verification: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(32), default="proposed")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    changes: Mapped[List["RecoveryOptionChange"]] = relationship(
        back_populates="option", cascade="all, delete-orphan"
    )


class RecoveryOptionChange(Base):
    __tablename__ = "recovery_option_changes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    recovery_option_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_options.id", ondelete="CASCADE"), index=True
    )
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    original_booking_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    alternative_inventory_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    proposed_booking: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    cost_delta_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    refund_estimate_minor: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    currency: Mapped[Optional[str]] = mapped_column(String(3), nullable=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False)

    option: Mapped["RecoveryOption"] = relationship(back_populates="changes")


class Decision(Base):
    __tablename__ = "decisions"
    __table_args__ = (UniqueConstraint("trip_id", "idempotency_key", name="uq_decision_idempotency"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(String(36), ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    disruption_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("disruptions.id", ondelete="CASCADE"), nullable=False
    )
    recovery_option_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("recovery_options.id", ondelete="CASCADE"), nullable=False
    )
    resulting_revision_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_revisions.id", ondelete="CASCADE"), nullable=False
    )
    actor_user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    traveler_acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class DemoRequest(Base):
    __tablename__ = "demo_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    full_name: Mapped[str] = mapped_column(Text, nullable=False)
    work_email: Mapped[str] = mapped_column(Text, nullable=False)
    company_name: Mapped[str] = mapped_column(Text, nullable=False)
    primary_role: Mapped[str] = mapped_column(Text, nullable=False)
    gds_systems: Mapped[List[str]] = mapped_column(JSON_COL, default=list)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
