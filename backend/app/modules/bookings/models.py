import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, JSON_COL


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    trip_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True
    )
    provider_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("providers.id", ondelete="SET NULL"), nullable=True
    )
    booking_kind: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # flight | train | cab | hotel | bus | activity
    provider_reference: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="confirmed"
    )  # pending_payment | confirmed | modification_pending | modified | cancelled | failed
    total_amount_minor: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    cancellation_policy_snapshot: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)
    provenance: Mapped[str] = mapped_column(String(32), default="SANDBOX")
    booked_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)

    flight_detail: Mapped[Optional["FlightDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    train_detail: Mapped[Optional["TrainDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    cab_detail: Mapped[Optional["CabDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    hotel_detail: Mapped[Optional["HotelDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    bus_detail: Mapped[Optional["BusDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )
    activity_detail: Mapped[Optional["ActivityDetail"]] = relationship(
        back_populates="booking", uselist=False, cascade="all, delete-orphan"
    )


class FlightDetail(Base):
    __tablename__ = "flight_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    airline_code: Mapped[str] = mapped_column(String(8), nullable=False)
    flight_number: Mapped[str] = mapped_column(String(24), nullable=False)
    pnr: Mapped[str] = mapped_column(String(16), nullable=False)
    origin_iata: Mapped[str] = mapped_column(String(8), nullable=False)
    destination_iata: Mapped[str] = mapped_column(String(8), nullable=False)
    departure_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    arrival_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cabin_class: Mapped[str] = mapped_column(String(32), default="Economy")
    fare_brand: Mapped[str] = mapped_column(String(64), default="Flexi")
    baggage_allowance: Mapped[Dict[str, Any]] = mapped_column(JSON_COL, default=dict)

    booking: Mapped["Booking"] = relationship(back_populates="flight_detail")


class TrainDetail(Base):
    __tablename__ = "train_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    train_number: Mapped[str] = mapped_column(String(24), nullable=False)
    train_name: Mapped[str] = mapped_column(Text, nullable=False)
    pnr: Mapped[str] = mapped_column(String(24), nullable=False)
    boarding_station_code: Mapped[str] = mapped_column(String(16), nullable=False)
    alighting_station_code: Mapped[str] = mapped_column(String(16), nullable=False)
    departure_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    arrival_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    travel_class: Mapped[str] = mapped_column(String(64), default="CC")
    quota: Mapped[str] = mapped_column(String(16), default="GN")

    booking: Mapped["Booking"] = relationship(back_populates="train_detail")


class CabDetail(Base):
    __tablename__ = "cab_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    vehicle_category: Mapped[str] = mapped_column(Text, nullable=False)
    pickup_address: Mapped[str] = mapped_column(Text, nullable=False)
    dropoff_address: Mapped[str] = mapped_column(Text, nullable=False)
    pickup_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    estimated_dropoff_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    grace_wait_minutes: Mapped[int] = mapped_column(Integer, default=45)
    slot_reallocation_eligible: Mapped[bool] = mapped_column(Boolean, default=False)
    released_from_booking_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)

    booking: Mapped["Booking"] = relationship(back_populates="cab_detail")


class HotelDetail(Base):
    __tablename__ = "hotel_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    property_name: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str] = mapped_column(Text, nullable=False)
    check_in_date: Mapped[date] = mapped_column(Date, nullable=False)
    check_out_date: Mapped[date] = mapped_column(Date, nullable=False)
    standard_checkin_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    late_arrival_hold_until_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    room_type: Mapped[str] = mapped_column(Text, default="Deluxe King")
    meal_plan: Mapped[str] = mapped_column(Text, default="Breakfast Included")

    booking: Mapped["Booking"] = relationship(back_populates="hotel_detail")


class BusDetail(Base):
    __tablename__ = "bus_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    operator_name: Mapped[str] = mapped_column(Text, nullable=False)
    route_number: Mapped[str] = mapped_column(String(32), nullable=False)
    boarding_point: Mapped[str] = mapped_column(Text, nullable=False)
    dropping_point: Mapped[str] = mapped_column(Text, nullable=False)
    departure_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    arrival_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    seat_type: Mapped[str] = mapped_column(Text, default="AC Seater")

    booking: Mapped["Booking"] = relationship(back_populates="bus_detail")


class ActivityDetail(Base):
    __tablename__ = "activity_details"

    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("bookings.id", ondelete="CASCADE"), primary_key=True
    )
    venue_name: Mapped[str] = mapped_column(Text, nullable=False)
    activity_type: Mapped[str] = mapped_column(Text, nullable=False)
    start_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_utc: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    party_size: Mapped[int] = mapped_column(Integer, default=1)
    no_show_cutoff_utc: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    booking: Mapped["Booking"] = relationship(back_populates="activity_detail")
