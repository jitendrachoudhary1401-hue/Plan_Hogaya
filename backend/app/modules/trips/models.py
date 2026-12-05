import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, JSON_COL


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Trip(Base):
    __tablename__ = "trips"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    reference_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    owner_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    organization_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("organizations.id", ondelete="CASCADE"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(Text, nullable=False)
    trip_mode: Mapped[str] = mapped_column(String(32), default="b2c")  # b2c | agency | corporate
    origin_city: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    destination_city: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    primary_timezone: Mapped[str] = mapped_column(Text, default="Asia/Kolkata")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    status: Mapped[str] = mapped_column(String(32), default="draft")  # draft | active | disrupted | completed | cancelled
    current_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    trip_travelers: Mapped[List["TripTraveler"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan"
    )
    itinerary_items: Mapped[List["ItineraryItem"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="ItineraryItem.sequence_order"
    )
    dependencies: Mapped[List["BookingDependency"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan"
    )
    revisions: Mapped[List["ItineraryRevision"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan", order_by="ItineraryRevision.revision_number"
    )


class TripTraveler(Base):
    __tablename__ = "trip_travelers"

    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), primary_key=True
    )
    traveler_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("travelers.id", ondelete="CASCADE"), primary_key=True
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, default=True)

    trip: Mapped["Trip"] = relationship(back_populates="trip_travelers")


class ItineraryItem(Base):
    __tablename__ = "itinerary_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    booking_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True, index=True)
    item_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # flight | train | cab | hotel | bus | activity | custom
    title: Mapped[str] = mapped_column(Text, nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, default=1)
    scheduled_start_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    scheduled_end_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_start_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_end_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    local_timezone: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location_name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location_code: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    latest_feasible_arrival_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    dependency_status: Mapped[str] = mapped_column(
        String(32), default="SAFE"
    )  # DIRECT | DOWNSTREAM | AT_RISK | SAFE | NEEDS_VERIFICATION | RECOVERY_PENDING | MODIFIED
    data_provenance: Mapped[str] = mapped_column(
        String(32), default="MANUAL"
    )  # LIVE_PROVIDER | SANDBOX | DEMO_ESTIMATE | MANUAL
    metadata_json: Mapped[Dict[str, Any]] = mapped_column("metadata", JSON_COL, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    trip: Mapped["Trip"] = relationship(back_populates="itinerary_items")


class BookingDependency(Base):
    __tablename__ = "booking_dependencies"
    __table_args__ = (
        CheckConstraint("predecessor_item_id <> successor_item_id", name="ck_dep_no_self_link"),
        CheckConstraint("required_buffer_minutes >= 0", name="ck_dep_req_buf_nonneg"),
        CheckConstraint("estimated_transit_minutes IS NULL OR estimated_transit_minutes >= 0", name="ck_dep_est_nonneg"),
        UniqueConstraint(
            "trip_id",
            "predecessor_item_id",
            "successor_item_id",
            "dependency_type",
            name="uq_trip_dep_edge",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    predecessor_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_items.id", ondelete="CASCADE"), nullable=False
    )
    successor_item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_items.id", ondelete="CASCADE"), nullable=False
    )
    dependency_type: Mapped[str] = mapped_column(
        String(32), default="connection"
    )  # transfer | connection | check_in | schedule
    required_buffer_minutes: Mapped[int] = mapped_column(Integer, default=30)
    estimated_transit_minutes: Mapped[Optional[int]] = mapped_column(Integer, default=15, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="healthy")  # healthy | tight | infeasible | unknown
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    trip: Mapped["Trip"] = relationship(back_populates="dependencies")


class ItineraryRevision(Base):
    __tablename__ = "itinerary_revisions"
    __table_args__ = (UniqueConstraint("trip_id", "revision_number", name="uq_trip_revision_num"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    revision_number: Mapped[int] = mapped_column(Integer, nullable=False)
    parent_revision_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    trigger_type: Mapped[str] = mapped_column(
        String(32), default="initial"
    )  # initial | booking_added | disruption_recovery | manual_edit
    created_by_user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)

    trip: Mapped["Trip"] = relationship(back_populates="revisions")
    items: Mapped[List["ItineraryRevisionItem"]] = relationship(
        back_populates="revision", cascade="all, delete-orphan"
    )


class ItineraryRevisionItem(Base):
    __tablename__ = "itinerary_revision_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    revision_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("itinerary_revisions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    itinerary_item_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)
    change_type: Mapped[str] = mapped_column(
        String(32), default="initial"
    )  # initial | kept | modified | replaced | cancelled | added
    snapshot: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, nullable=False)

    revision: Mapped["ItineraryRevision"] = relationship(back_populates="items")
