import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.bookings.models import (
    ActivityDetail,
    Booking,
    BusDetail,
    CabDetail,
    FlightDetail,
    HotelDetail,
    TrainDetail,
)
from app.modules.finance.service import create_idempotent_payment_intent, request_booking_refund
from app.modules.identity.models import User
from app.modules.operations.service import record_audit_event
from app.modules.providers.service import ensure_standard_providers, execute_sandbox_provider_operation
from app.modules.trips.models import ItineraryItem, Trip
from app.modules.trips.service import add_itinerary_item, as_utc, create_revision_snapshot


def _attach_booking_detail(
    db: Session,
    *,
    booking: Booking,
    kind: str,
    dep: datetime,
    arr: datetime,
    origin_code: str,
    dest_code: str,
    origin_name: str,
    dest_name: str,
    details: Dict[str, Any],
) -> None:
    pnr = f"PNR{secrets.token_hex(3).upper()}"
    if kind == "flight":
        db.add(
            FlightDetail(
                booking_id=booking.id,
                airline_code=details.get("airline_code", "AI"),
                flight_number=details.get("flight_number", "AI-805"),
                pnr=details.get("pnr", pnr),
                origin_iata=details.get("origin_iata", origin_code)[:3],
                destination_iata=details.get("destination_iata", dest_code)[:3],
                departure_utc=dep,
                arrival_utc=arr,
                cabin_class=details.get("cabin_class", "Economy"),
                fare_brand=details.get("fare_brand", "Flexi"),
                baggage_allowance=details.get("baggage_allowance", {"cabin_kg": 7, "checkin_kg": 15}),
            )
        )
    elif kind == "train":
        db.add(
            TrainDetail(
                booking_id=booking.id,
                train_number=details.get("train_number", "22223"),
                train_name=details.get("train_name", "Vande Bharat Express"),
                pnr=details.get("pnr", f"421{secrets.randbelow(8999999)+1000000}"),
                boarding_station_code=details.get("boarding_station_code", origin_code),
                alighting_station_code=details.get("alighting_station_code", dest_code),
                departure_utc=dep,
                arrival_utc=arr,
                travel_class=details.get("travel_class", "EC"),
                quota=details.get("quota", "GN"),
            )
        )
    elif kind == "cab":
        db.add(
            CabDetail(
                booking_id=booking.id,
                vehicle_category=details.get("vehicle_category", "Executive Sedan"),
                pickup_address=details.get("pickup_address", f"{origin_name} Terminal"),
                dropoff_address=details.get("dropoff_address", f"{dest_name} City Center"),
                pickup_utc=dep,
                estimated_dropoff_utc=arr,
                grace_wait_minutes=int(details.get("grace_wait_minutes", 45)),
                slot_reallocation_eligible=bool(details.get("slot_reallocation_eligible", True)),
            )
        )
    elif kind == "hotel":
        db.add(
            HotelDetail(
                booking_id=booking.id,
                property_name=details.get("property_name", f"{dest_name} Grand Hotel"),
                city=details.get("city", dest_name),
                check_in_date=dep.date(),
                check_out_date=arr.date(),
                standard_checkin_utc=dep,
                late_arrival_hold_until_utc=details.get("late_arrival_hold_until_utc"),
                room_type=details.get("room_type", "Deluxe King"),
                meal_plan=details.get("meal_plan", "Breakfast Included"),
            )
        )
    elif kind == "bus":
        db.add(
            BusDetail(
                booking_id=booking.id,
                operator_name=details.get("operator_name", "Shivneri Express"),
                route_number=details.get("route_number", "MSRTC-901"),
                boarding_point=details.get("boarding_point", origin_name),
                dropping_point=details.get("dropping_point", dest_name),
                departure_utc=dep,
                arrival_utc=arr,
                seat_type=details.get("seat_type", "AC Seater"),
            )
        )
    else:
        db.add(
            ActivityDetail(
                booking_id=booking.id,
                venue_name=details.get("venue_name", f"{dest_name} Business Center"),
                activity_type=details.get("activity_type", "Business Meeting"),
                start_utc=dep,
                end_utc=arr,
                party_size=int(details.get("party_size", 1)),
            )
        )


def serialize_booking(b: Booking) -> dict:
    detail: Dict[str, Any] = {}
    if b.flight_detail:
        fd = b.flight_detail
        detail = {
            "airline_code": fd.airline_code,
            "flight_number": fd.flight_number,
            "pnr": fd.pnr,
            "origin_iata": fd.origin_iata,
            "destination_iata": fd.destination_iata,
            "departure_utc": as_utc(fd.departure_utc).isoformat(),
            "arrival_utc": as_utc(fd.arrival_utc).isoformat(),
            "cabin_class": fd.cabin_class,
            "fare_brand": fd.fare_brand,
            "baggage_allowance": fd.baggage_allowance,
        }
    elif b.train_detail:
        td = b.train_detail
        detail = {
            "train_number": td.train_number,
            "train_name": td.train_name,
            "pnr": td.pnr,
            "boarding_station_code": td.boarding_station_code,
            "alighting_station_code": td.alighting_station_code,
            "departure_utc": as_utc(td.departure_utc).isoformat(),
            "arrival_utc": as_utc(td.arrival_utc).isoformat(),
            "travel_class": td.travel_class,
            "quota": td.quota,
        }
    elif b.cab_detail:
        cd = b.cab_detail
        detail = {
            "vehicle_category": cd.vehicle_category,
            "pickup_address": cd.pickup_address,
            "dropoff_address": cd.dropoff_address,
            "pickup_utc": as_utc(cd.pickup_utc).isoformat(),
            "estimated_dropoff_utc": as_utc(cd.estimated_dropoff_utc).isoformat(),
            "grace_wait_minutes": cd.grace_wait_minutes,
            "slot_reallocation_eligible": cd.slot_reallocation_eligible,
        }
    elif b.hotel_detail:
        hd = b.hotel_detail
        detail = {
            "property_name": hd.property_name,
            "city": hd.city,
            "check_in_date": hd.check_in_date.isoformat(),
            "check_out_date": hd.check_out_date.isoformat(),
            "standard_checkin_utc": as_utc(hd.standard_checkin_utc).isoformat(),
            "late_arrival_hold_until_utc": as_utc(hd.late_arrival_hold_until_utc).isoformat()
            if hd.late_arrival_hold_until_utc
            else None,
            "room_type": hd.room_type,
            "meal_plan": hd.meal_plan,
        }
    elif b.bus_detail:
        bd = b.bus_detail
        detail = {
            "operator_name": bd.operator_name,
            "route_number": bd.route_number,
            "boarding_point": bd.boarding_point,
            "dropping_point": bd.dropping_point,
            "departure_utc": as_utc(bd.departure_utc).isoformat(),
            "arrival_utc": as_utc(bd.arrival_utc).isoformat(),
            "seat_type": bd.seat_type,
        }
    elif b.activity_detail:
        ad = b.activity_detail
        detail = {
            "venue_name": ad.venue_name,
            "activity_type": ad.activity_type,
            "start_utc": as_utc(ad.start_utc).isoformat(),
            "end_utc": as_utc(ad.end_utc).isoformat(),
            "party_size": ad.party_size,
        }

    return {
        "id": b.id,
        "trip_id": b.trip_id,
        "booking_kind": b.booking_kind,
        "provider_reference": b.provider_reference,
        "status": b.status,
        "total_amount_minor": b.total_amount_minor,
        "currency": b.currency,
        "cancellation_policy_snapshot": b.cancellation_policy_snapshot,
        "provenance": b.provenance,
        "confirmed_at": as_utc(b.confirmed_at).isoformat() if b.confirmed_at else None,
        "details": detail,
    }


def create_trip_booking(
    db: Session,
    *,
    trip: Trip,
    actor: User,
    booking_kind: str,
    provider_code: Optional[str],
    title: str,
    total_amount_minor: int,
    currency: str,
    provenance: str,
    departure_utc: datetime,
    arrival_utc: datetime,
    local_timezone: str,
    origin_name: str,
    origin_code: str,
    destination_name: str,
    destination_code: str,
    cancellation_policy_snapshot: Dict[str, Any],
    details: Dict[str, Any],
    connect_from_item_id: Optional[str] = None,
    required_buffer_minutes: int = 30,
    estimated_transit_minutes: int = 15,
    idempotency_key: Optional[str] = None,
    auto_capture_payment: bool = True,
    commit: bool = True,
) -> tuple[Booking, ItineraryItem]:
    providers = ensure_standard_providers(db)
    provider = providers.get(provider_code or "") or next(
        (p for p in providers.values() if p.category == booking_kind), None
    )

    dep = as_utc(departure_utc)
    arr = as_utc(arrival_utc)

    payment_res = None
    if auto_capture_payment:
        idem = idempotency_key or f"bk_{trip.id}_{secrets.token_hex(6)}"
        payment_res = create_idempotent_payment_intent(
            db,
            trip=trip,
            user_id=actor.id,
            amount_minor=total_amount_minor,
            currency=currency,
            purpose="initial_booking",
            idempotency_key=idem,
            capture_immediately=True,
            commit=False,
        )

    _, prov_ref = execute_sandbox_provider_operation(
        db,
        provider_code=provider.code if provider else None,
        category=booking_kind,
        operation=f"booking.create.{booking_kind}",
        payload={"trip_id": trip.id, "title": title, "amount_minor": total_amount_minor},
    )

    booking = Booking(
        trip_id=trip.id,
        provider_id=provider.id if provider else None,
        booking_kind=booking_kind,
        provider_reference=prov_ref,
        status="confirmed" if auto_capture_payment else "pending_payment",
        total_amount_minor=total_amount_minor,
        currency=currency.upper(),
        cancellation_policy_snapshot=cancellation_policy_snapshot
        or {"refundable": True, "summary": "Standard sandbox policy"},
        provenance=provenance,
        booked_by_user_id=actor.id,
        confirmed_at=datetime.now(timezone.utc) if auto_capture_payment else None,
    )
    db.add(booking)
    db.flush()

    _attach_booking_detail(
        db,
        booking=booking,
        kind=booking_kind,
        dep=dep,
        arr=arr,
        origin_code=origin_code,
        dest_code=destination_code,
        origin_name=origin_name,
        dest_name=destination_name,
        details=details,
    )
    db.flush()

    item = add_itinerary_item(
        db,
        trip=trip,
        actor=actor,
        item_type=booking_kind,
        title=title,
        scheduled_start_utc=dep,
        scheduled_end_utc=arr,
        local_timezone=local_timezone,
        location_name=f"{origin_name} → {destination_name}" if origin_name != destination_name else destination_name,
        location_code=f"{origin_code}-{destination_code}" if origin_code != destination_code else destination_code,
        data_provenance=provenance,
        metadata={
            "provider_code": provider.code if provider else "sandbox",
            "provider_reference": prov_ref,
            "total_amount_minor": total_amount_minor,
            "currency": currency.upper(),
            "payment_status": booking.status,
            **details,
        },
        booking_id=booking.id,
        connect_from_item_id=connect_from_item_id,
        required_buffer_minutes=required_buffer_minutes,
        estimated_transit_minutes=estimated_transit_minutes,
        create_revision=True,
        commit=False,
    )

    record_audit_event(
        db,
        entity_type="booking",
        entity_id=booking.id,
        action="booking.confirmed" if booking.status == "confirmed" else "booking.created",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"kind": booking_kind, "provider_ref": prov_ref, "provenance": provenance},
    )
    if commit:
        db.commit()
        db.refresh(booking)
        db.refresh(item)
    return booking, item


def check_cab_reallocation_eligibility(db: Session, *, booking: Booking, delayed_arrival_utc: datetime) -> dict:
    if booking.booking_kind != "cab" or not booking.cab_detail:
        raise ApiError(422, "NOT_A_CAB_BOOKING", "Reallocation check applies only to cab bookings.")

    cd = booking.cab_detail
    orig_pickup = as_utc(cd.pickup_utc)
    delayed_dt = as_utc(delayed_arrival_utc)
    delta_mins = int((delayed_dt - orig_pickup).total_seconds() // 60)

    if not cd.slot_reallocation_eligible:
        return {
            "booking_id": booking.id,
            "eligible": False,
            "reason": "Provider policy on this vehicle category does not permit slot reallocation.",
            "delay_minutes": delta_mins,
            "grace_wait_minutes": cd.grace_wait_minutes,
            "provenance": booking.provenance,
        }

    within_grace = delta_mins <= cd.grace_wait_minutes
    return {
        "booking_id": booking.id,
        "eligible": True,
        "within_grace_wait": within_grace,
        "delay_minutes": delta_mins,
        "grace_wait_minutes": cd.grace_wait_minutes,
        "proposed_new_pickup_utc": delayed_dt.isoformat(),
        "estimated_penalty_saved_minor": 0 if within_grace else booking.total_amount_minor,
        "reason": (
            f"Covered under {cd.grace_wait_minutes}m delay grace wait."
            if within_grace
            else "Eligible for sandbox supplier cab slot release & driver reassignment without forfeiture."
        ),
        "provenance": booking.provenance,
    }


def cancel_booking(db: Session, *, booking: Booking, trip: Trip, actor: User, reason: str) -> dict:
    if booking.status == "cancelled":
        raise ApiError(409, "BOOKING_ALREADY_CANCELLED", "This booking is already cancelled.")

    _, cancel_ref = execute_sandbox_provider_operation(
        db,
        provider_code=None,
        category=booking.booking_kind,
        operation=f"booking.cancel.{booking.booking_kind}",
        payload={"booking_id": booking.id, "provider_ref": booking.provider_reference},
    )
    booking.status = "cancelled"
    refund = request_booking_refund(
        db,
        booking=booking,
        trip=trip,
        actor_id=actor.id,
        reason=reason,
        commit=False,
    )
    item = db.query(ItineraryItem).filter(ItineraryItem.booking_id == booking.id).first()
    overrides = {}
    if item:
        item.dependency_status = "MODIFIED"
        overrides[item.id] = "cancelled"

    create_revision_snapshot(
        db,
        trip=trip,
        actor_id=actor.id,
        trigger_type="manual_edit",
        summary=f"Cancelled booking {booking.provider_reference} (Provider ref {cancel_ref})",
        change_overrides=overrides,
    )
    db.commit()
    return {
        "booking": serialize_booking(booking),
        "provider_cancel_ref": cancel_ref,
        "refund_status": refund.status,
        "estimated_refund_minor": refund.amount_minor,
    }
