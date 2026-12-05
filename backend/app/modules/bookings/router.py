from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.modules.bookings.models import Booking
from app.modules.bookings.schemas import BookingCreateRequest, CabReallocationCheckRequest
from app.modules.bookings.service import (
    cancel_booking,
    check_cab_reallocation_eligibility,
    create_trip_booking,
    serialize_booking,
)
from app.modules.identity.models import User
from app.modules.identity.service import get_current_user
from app.modules.trips.service import get_trip_for_user, serialize_item

router = APIRouter(tags=["bookings"])


@router.post("/trips/{trip_id}/bookings", status_code=201)
def create_booking_endpoint(
    trip_id: str,
    payload: BookingCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    booking, item = create_trip_booking(
        db,
        trip=trip,
        actor=user,
        booking_kind=payload.booking_kind,
        provider_code=payload.provider_code,
        title=payload.title,
        total_amount_minor=payload.total_amount_minor,
        currency=payload.currency,
        provenance=payload.provenance,
        departure_utc=payload.departure_utc,
        arrival_utc=payload.arrival_utc,
        local_timezone=payload.local_timezone,
        origin_name=payload.origin_name,
        origin_code=payload.origin_code,
        destination_name=payload.destination_name,
        destination_code=payload.destination_code,
        cancellation_policy_snapshot=payload.cancellation_policy_snapshot,
        details=payload.details,
        connect_from_item_id=payload.connect_from_item_id,
        required_buffer_minutes=payload.required_buffer_minutes,
        estimated_transit_minutes=payload.estimated_transit_minutes,
        idempotency_key=payload.idempotency_key,
        auto_capture_payment=payload.auto_capture_payment,
    )
    return {"booking": serialize_booking(booking), "itinerary_item": serialize_item(item)}


@router.get("/trips/{trip_id}/bookings")
def list_trip_bookings_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    bookings = (
        db.query(Booking)
        .filter(Booking.trip_id == trip.id)
        .order_by(Booking.created_at.asc())
        .all()
    )
    return {"bookings": [serialize_booking(b) for b in bookings]}


@router.post("/cabs/reallocation-check")
def cab_reallocation_check_endpoint(
    payload: CabReallocationCheckRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")
    get_trip_for_user(db, booking.trip_id, user)
    return check_cab_reallocation_eligibility(
        db, booking=booking, delayed_arrival_utc=payload.delayed_arrival_utc
    )


@router.post("/bookings/{booking_id}/cancel")
def cancel_booking_endpoint(
    booking_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")
    trip = get_trip_for_user(db, booking.trip_id, user)
    return cancel_booking(db, booking=booking, trip=trip, actor=user, reason="Cancelled via Plan_Hogaya workspace")
