from datetime import date, datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.modules.bookings.service import create_trip_booking
from app.modules.identity.models import User
from app.modules.recovery.service import generate_recovery_plans, report_disruption
from app.modules.trips.models import Trip
from app.modules.trips.service import add_booking_dependency, create_trip


def _ist(d: date, h: int, m: int, day_offset: int = 0) -> datetime:
    dt = datetime(d.year, d.month, d.day, h, m, tzinfo=timezone(timedelta(hours=5, minutes=30))) + timedelta(
        days=day_offset
    )
    return dt.astimezone(timezone.utc)


def seed_demo_connected_trip(
    db: Session,
    *,
    creator: User,
    organization_id: Optional[str] = None,
    scenario: str = "delhi_mumbai_pune",
    with_disruption: bool = False,
) -> dict:
    start = date(2026, 12, 18)
    end = date(2026, 12, 20)
    mode = "agency" if organization_id else "b2c"

    if scenario == "bengaluru_hyderabad_executive":
        trip = create_trip(
            db,
            creator=creator,
            title="Bengaluru → Hyderabad Executive Circuit (Sandbox Demo)",
            organization_id=organization_id,
            trip_mode=mode,
            origin_city="Bengaluru",
            destination_city="Hyderabad",
            start_date=start,
            end_date=end,
            primary_timezone="Asia/Kolkata",
            currency="INR",
            primary_traveler_name=creator.full_name,
        )
        _, b1 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="flight",
            provider_code="amadeus-sandbox",
            title="IndiGo 6E-612 · BLR → HYD",
            total_amount_minor=543000,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 9, 15),
            arrival_utc=_ist(start, 10, 35),
            local_timezone="Asia/Kolkata",
            origin_name="Bengaluru",
            origin_code="BLR",
            destination_name="Hyderabad",
            destination_code="HYD",
            cancellation_policy_snapshot={"refundable": True, "summary": "Corporate Flex modification allowed"},
            details={"airline_code": "6E", "flight_number": "6E-612", "origin_iata": "BLR", "destination_iata": "HYD"},
        )
        _, b2 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="cab",
            provider_code="uber-mobility-sandbox",
            title="BYD Electric Priority Transfer · RGIA → HITEC City",
            total_amount_minor=215000,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 11, 5),
            arrival_utc=_ist(start, 11, 55),
            local_timezone="Asia/Kolkata",
            origin_name="Hyderabad Airport",
            origin_code="HYD",
            destination_name="HITEC City",
            destination_code="HYD",
            cancellation_policy_snapshot={"refundable": True, "summary": "60m grace wait + reallocation eligible"},
            details={"vehicle_category": "Premium Electric SUV", "grace_wait_minutes": 60, "slot_reallocation_eligible": True},
            connect_from_item_id=b1.id,
            required_buffer_minutes=20,
            estimated_transit_minutes=10,
        )
        _, b3 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="hotel",
            provider_code="hotelbeds-sandbox",
            title="ITC Kohenur · HITEC City Check-in",
            total_amount_minor=1390000,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 14, 0),
            arrival_utc=_ist(start, 11, 0, day_offset=1),
            local_timezone="Asia/Kolkata",
            origin_name="Hyderabad",
            origin_code="HYD",
            destination_name="ITC Kohenur",
            destination_code="HYD",
            cancellation_policy_snapshot={"refundable": True, "summary": "Late check-in hold supported"},
            details={"property_name": "ITC Kohenur", "city": "Hyderabad", "room_type": "Executive Club"},
            connect_from_item_id=b2.id,
            required_buffer_minutes=30,
            estimated_transit_minutes=15,
        )
        first_item = b1
    else:
        trip = create_trip(
            db,
            creator=creator,
            title="Delhi → Mumbai → Pune Connected Summit (Sandbox Demo)",
            organization_id=organization_id,
            trip_mode=mode,
            origin_city="Delhi",
            destination_city="Pune",
            start_date=start,
            end_date=end,
            primary_timezone="Asia/Kolkata",
            currency="INR",
            primary_traveler_name=creator.full_name,
        )
        _, i1 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="flight",
            provider_code="amadeus-sandbox",
            title="Air India AI-805 · DEL → BOM",
            total_amount_minor=629700,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 14, 15),
            arrival_utc=_ist(start, 16, 25),
            local_timezone="Asia/Kolkata",
            origin_name="Delhi",
            origin_code="DEL",
            destination_name="Mumbai",
            destination_code="BOM",
            cancellation_policy_snapshot={"refundable": True, "summary": "Flexi Saver: 85% refund or free shift"},
            details={"airline_code": "AI", "flight_number": "AI-805", "origin_iata": "DEL", "destination_iata": "BOM", "cabin_class": "Economy"},
        )
        _, i2 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="cab",
            provider_code="uber-mobility-sandbox",
            title="Airport Priority Sedan · BOM T2 → Bandra West",
            total_amount_minor=179150,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 17, 10),
            arrival_utc=_ist(start, 17, 55),
            local_timezone="Asia/Kolkata",
            origin_name="BOM Terminal T2",
            origin_code="BOM",
            destination_name="Bandra West",
            destination_code="BOM",
            cancellation_policy_snapshot={"refundable": True, "summary": "45m grace wait + smart slot reallocation eligible"},
            details={"vehicle_category": "Executive Sedan", "grace_wait_minutes": 45, "slot_reallocation_eligible": True},
            connect_from_item_id=i1.id,
            required_buffer_minutes=25,
            estimated_transit_minutes=20,
        )
        _, i3 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="hotel",
            provider_code="hotelbeds-sandbox",
            title="Taj Lands End · Mumbai Check-in",
            total_amount_minor=1711000,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 18, 15),
            arrival_utc=_ist(start, 11, 0, day_offset=1),
            local_timezone="Asia/Kolkata",
            origin_name="Mumbai",
            origin_code="BOM",
            destination_name="Taj Lands End",
            destination_code="BOM",
            cancellation_policy_snapshot={"refundable": True, "summary": "Late check-in guarantee until 23:30 IST"},
            details={"property_name": "Taj Lands End", "city": "Mumbai", "room_type": "Luxury Deluxe King"},
            connect_from_item_id=i2.id,
            required_buffer_minutes=15,
            estimated_transit_minutes=5,
        )
        _, i4 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="activity",
            provider_code="viator-sandbox",
            title="BKC Leadership Strategy Dinner & Briefing",
            total_amount_minor=413000,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 19, 30),
            arrival_utc=_ist(start, 21, 15),
            local_timezone="Asia/Kolkata",
            origin_name="Taj Lands End",
            origin_code="BOM",
            destination_name="BKC Convention Hub",
            destination_code="BOM",
            cancellation_policy_snapshot={"refundable": True, "summary": "Reschedulable up to 3h prior"},
            details={"venue_name": "BKC Convention Hub", "activity_type": "Business Meeting", "party_size": 4},
            connect_from_item_id=i3.id,
            required_buffer_minutes=30,
            estimated_transit_minutes=25,
        )
        _, i5 = create_trip_booking(
            db,
            trip=trip,
            actor=creator,
            booking_kind="train",
            provider_code="irctc-sandbox",
            title="Vande Bharat Express (22223) · CSMT → Pune Jn",
            total_amount_minor=240100,
            currency="INR",
            provenance="SANDBOX",
            departure_utc=_ist(start, 6, 40, day_offset=1),
            arrival_utc=_ist(start, 9, 55, day_offset=1),
            local_timezone="Asia/Kolkata",
            origin_name="Mumbai CSMT",
            origin_code="CSMT",
            destination_name="Pune Jn",
            destination_code="PUNE",
            cancellation_policy_snapshot={"refundable": True, "summary": "Full refund minus INR 240 up to 4h prior"},
            details={"train_number": "22223", "train_name": "Vande Bharat Express", "travel_class": "EC"},
            connect_from_item_id=i3.id,
            required_buffer_minutes=45,
            estimated_transit_minutes=35,
        )
        first_item = i1

    disruption_id = None
    if with_disruption:
        disruption = report_disruption(
            db,
            trip=trip,
            actor=creator,
            affected_item_id=first_item.id,
            disruption_type="delay",
            severity="high",
            delay_minutes=135,
            source_provenance="SIMULATED_EVENT",
            description=(
                f"Simulated air traffic congestion delay (+135m) on {first_item.title}. "
                "Downstream airport cab pickup and evening briefing buffer are impacted."
            ),
        )
        generate_recovery_plans(db, disruption=disruption, trip=trip, actor=creator)
        disruption_id = disruption.id

    db.refresh(trip)
    return {"trip_id": trip.id, "reference_code": trip.reference_code, "disruption_id": disruption_id}
