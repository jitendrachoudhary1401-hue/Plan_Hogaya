from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Dict

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.models import (
    AlternativeInventory,
    ApiToken,
    AuditLog,
    Booking,
    Decision,
    Dependency,
    Disruption,
    RecoveryOption,
    Tenant,
    Trip,
    User,
)
from app.services.impact_engine import analyze_disruption_impacts
from app.services.recovery_planner import generate_recovery_options
from app.services.revision_service import apply_decision_revision, create_initial_revision


def _ist(year: int, month: int, day: int, hour: int, minute: int) -> datetime:
    ist = timezone(timedelta(hours=5, minutes=30))
    return datetime(year, month, day, hour, minute, tzinfo=ist).astimezone(timezone.utc)


def _utc(year: int, month: int, day: int, hour: int, minute: int) -> datetime:
    return datetime(year, month, day, hour, minute, tzinfo=timezone.utc)


def seed_demo_catalog(db: Session) -> None:
    if db.query(AlternativeInventory).count() > 0:
        return

    now = datetime.now(timezone.utc)
    # Mumbai Arrival Scenario (AI-310 +135m delay) — 3 distinct coordinated options
    catalog = [
        # Option A: Balanced Concierge Reschedule (+₹650 INR)
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="transfer",
            provider_name="Blacklane Mumbai (Demo)",
            title="Blacklane Chauffeur Rescheduled (21:15 IST)",
            starts_at=_ist(2026, 11, 18, 21, 15),
            ends_at=_ist(2026, 11, 18, 22, 0),
            origin_code="BOM T2",
            destination_code="St. Regis Mumbai",
            price_minor=485000,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: +₹650 INR wait-window shift fee; 30m prior notice required.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.92,
            metadata_json={
                "bundle_key": "plan_a_concierge",
                "bundle_title": "Balanced Concierge Reschedule",
                "bundle_summary": "Shift private chauffeur pickup to 21:15 IST and convert San-Qi dinner to 22:15 in-suite tasting.",
                "target_kind": "transfer",
                "action": "reschedule",
                "cost_delta_minor": 65000,
                "refund_estimate_minor": 0,
                "estimated_delay_minutes": 45,
                "convenience_score": 0.94,
                "policy_impact": "+₹650 INR reschedule delta; avoids ₹4,200 no-show forfeiture.",
                "change_reason": "Matches revised AI-310 arrival (20:45 IST) + 30m baggage turnaround.",
            },
        ),
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="activity",
            provider_name="The St. Regis / San-Qi (Demo)",
            title="San-Qi Tasting Menu (In-Suite Dining 22:15 IST)",
            starts_at=_ist(2026, 11, 18, 22, 15),
            ends_at=_ist(2026, 11, 18, 23, 30),
            origin_code="St. Regis Suite",
            destination_code="St. Regis Suite",
            price_minor=0,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: Executive chef converts restaurant table to in-suite course without penalty.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.88,
            metadata_json={
                "bundle_key": "plan_a_concierge",
                "target_kind": "activity",
                "action": "reschedule",
                "cost_delta_minor": 0,
                "refund_estimate_minor": 0,
                "change_reason": "Preserves client welcome dinner in-suite after 21:55 hotel arrival.",
            },
        ),
        # Option B: On-Demand Airport Taxi Switch (+₹1,800 INR)
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="transfer",
            provider_name="BOM Priority Prepaid Cab / Kaali-Peeli (Demo)",
            title="On-Demand Airport Priority Cab (21:10 IST)",
            starts_at=_ist(2026, 11, 18, 21, 10),
            ends_at=_ist(2026, 11, 18, 21, 55),
            origin_code="BOM T2",
            destination_code="St. Regis Mumbai",
            price_minor=180000,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: Release booked chauffeur (₹0 cancellation if notified now); curb taxi ~₹1,800 (~₹540 metered reference for ~24 km).",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.85,
            metadata_json={
                "bundle_key": "plan_b_taxi",
                "bundle_title": "On-Demand Airport Taxi Switch",
                "bundle_summary": "Cancel pre-booked chauffeur penalty-free and board priority airport cab upon landing.",
                "target_kind": "transfer",
                "action": "replace",
                "cost_delta_minor": 180000,
                "refund_estimate_minor": 420000,
                "estimated_delay_minutes": 35,
                "convenience_score": 0.78,
                "policy_impact": "+₹1,800 INR new cab estimate; ₹4,200 original chauffeur refunded if cancelled before cutoff.",
                "change_reason": "Fastest curb departure (~10 min queue) with no schedule lock-in.",
            },
        ),
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="activity",
            provider_name="The St. Regis / San-Qi (Demo)",
            title="San-Qi Late In-Room Menu (22:05 IST)",
            starts_at=_ist(2026, 11, 18, 22, 5),
            ends_at=_ist(2026, 11, 18, 23, 15),
            origin_code="St. Regis Suite",
            destination_code="St. Regis Suite",
            price_minor=0,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: Room dining open 24/7; formal table released.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.85,
            metadata_json={
                "bundle_key": "plan_b_taxi",
                "target_kind": "activity",
                "action": "reschedule",
                "cost_delta_minor": 0,
                "refund_estimate_minor": 0,
                "change_reason": "Matches earlier taxi arrival at hotel.",
            },
        ),
        # Option C: Shared Shuttle & Dinner Credit (₹0 extra cost)
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="transfer",
            provider_name="St. Regis Shared Shuttle (Demo)",
            title="St. Regis Complimentary Shared Shuttle (21:30 IST)",
            starts_at=_ist(2026, 11, 18, 21, 30),
            ends_at=_ist(2026, 11, 18, 22, 30),
            origin_code="BOM T2",
            destination_code="St. Regis Mumbai",
            price_minor=0,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: Zero incremental spend; shared shuttle departs every 30 min.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.79,
            metadata_json={
                "bundle_key": "plan_c_budget",
                "bundle_title": "Shared Shuttle & Dinner Credit",
                "bundle_summary": "Move to complimentary 21:30 hotel shuttle and cancel formal dinner for ₹3,500 F&B voucher.",
                "target_kind": "transfer",
                "action": "replace",
                "cost_delta_minor": 0,
                "refund_estimate_minor": 420000,
                "estimated_delay_minutes": 75,
                "convenience_score": 0.62,
                "policy_impact": "₹0 extra cost; cancels formal client dinner for ₹3,500 hotel credit.",
                "change_reason": "Zero-budget-delta mitigation using complimentary hotel shuttle.",
            },
        ),
        AlternativeInventory(
            scenario_key="mumbai_arrival",
            kind="activity",
            provider_name="San-Qi Restaurant (Demo)",
            title="San-Qi Dinner Cancelled (F&B Credit Voucher)",
            starts_at=None,
            ends_at=None,
            origin_code="Lower Parel",
            destination_code="Lower Parel",
            price_minor=0,
            currency="INR",
            availability_status="estimated",
            policy_summary="Demo estimate: Cancel dinner table; ₹3,500 F&B voucher issued for breakfast/lunch.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.76,
            metadata_json={
                "bundle_key": "plan_c_budget",
                "target_kind": "activity",
                "action": "cancel",
                "cost_delta_minor": 0,
                "refund_estimate_minor": 350000,
                "change_reason": "Traveler arrives after 22:00 kitchen seating cutoff.",
            },
        ),
        # London Fog Scenario
        AlternativeInventory(
            scenario_key="london_fog",
            kind="flight",
            provider_name="British Airways / AA Codeshare (Demo)",
            title="Rebook BA-179 / AA-107 (Departs 18:15 GMT)",
            starts_at=_utc(2026, 11, 19, 18, 15),
            ends_at=_utc(2026, 11, 19, 21, 10),
            origin_code="LHR",
            destination_code="JFK",
            price_minor=45000,
            currency="USD",
            availability_status="estimated",
            policy_summary="Demo estimate: IROPS weather waiver may apply; verify carrier fare rules.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.84,
            metadata_json={
                "bundle_key": "lhr_later_flight",
                "bundle_title": "Protect Connection via Next Direct LHR-JFK",
                "bundle_summary": "Move to next direct departure (18:15 GMT) and shift JFK car service accordingly.",
                "target_kind": "flight",
                "action": "replace",
                "cost_delta_minor": 18000,
                "refund_estimate_minor": 0,
                "estimated_delay_minutes": 95,
                "convenience_score": 0.88,
                "policy_impact": "Estimated +$180 fare/re-issue delta unless weather waiver confirmed.",
                "change_reason": "Eliminates tight 35-min fog layover misconnection risk.",
            },
        ),
        AlternativeInventory(
            scenario_key="london_fog",
            kind="transfer",
            provider_name="Carey JFK Chauffeur (Demo)",
            title="JFK Car Pickup Shifted (21:45 EST)",
            starts_at=_utc(2026, 11, 20, 2, 45),
            ends_at=_utc(2026, 11, 20, 3, 30),
            origin_code="JFK",
            destination_code="Midtown NYC",
            price_minor=15000,
            currency="USD",
            availability_status="estimated",
            policy_summary="Demo estimate: Free pickup shift with 2h notice.",
            source_type="demo",
            source_retrieved_at=now,
            confidence=0.9,
            metadata_json={
                "bundle_key": "lhr_later_flight",
                "target_kind": "transfer",
                "action": "reschedule",
                "cost_delta_minor": 0,
                "refund_estimate_minor": 0,
                "change_reason": "Aligns ground pickup with BA-179 arrival.",
            },
        ),
    ]
    db.add_all(catalog)
    db.commit()


def create_scenario_trip(
    db: Session,
    tenant_id: str,
    actor_id: str,
    scenario_key: str,
) -> Trip:
    if scenario_key == "mumbai_arrival":
        trip = Trip(
            tenant_id=tenant_id,
            case_code="#RT-8921",
            traveler_label="Priya Sharma",
            traveler_role="VP Technology • Horizon Corporate Enterprises",
            traveler_tier="VIP Tier 1",
            traveler_phone="+91 98201 54321",
            traveler_email="p.sharma@horizoncorp.internal",
            emergency_contact="+91 98200 11223 (Raj Sharma)",
            policy_summary="Policy Class A — Demo fixture itinerary",
            start_date=date(2026, 11, 18),
            end_date=date(2026, 11, 19),
            display_timezone="Asia/Kolkata",
            currency="INR",
            status="active",
            demo_scenario_key="mumbai_arrival",
        )
        db.add(trip)
        db.flush()

        b1 = Booking(
            trip_id=trip.id,
            kind="flight",
            provider_name="Air India (Demo)",
            provider_reference="PNR-8F2Q9A",
            title="Air India AI-310 (DEL -> BOM)",
            status="disrupted",
            starts_at=_ist(2026, 11, 18, 16, 15),
            ends_at=_ist(2026, 11, 18, 18, 30),
            timezone="Asia/Kolkata",
            origin_name="Indira Gandhi Int'l",
            origin_code="DEL",
            destination_name="Chhatrapati Shivaji Int'l T2",
            destination_code="BOM",
            estimated_price_minor=1250000,
            currency="INR",
            cancellation_policy="Corporate Flex — same-day rebooking permitted subject to inventory.",
            source_type="demo",
            metadata_json={"seat": "2D", "baggage_turnaround_minutes": 30},
        )
        b2 = Booking(
            trip_id=trip.id,
            kind="transfer",
            provider_name="Blacklane Mumbai (Demo)",
            provider_reference="BLK-4912",
            title="Private Chauffeur (BOM T2 -> St. Regis)",
            status="confirmed",
            starts_at=_ist(2026, 11, 18, 19, 15),
            ends_at=_ist(2026, 11, 18, 20, 0),
            timezone="Asia/Kolkata",
            origin_name="Mumbai T2 Arrivals",
            origin_code="BOM",
            destination_name="The St. Regis Lower Parel",
            destination_code="STR-BOM",
            estimated_price_minor=420000,
            currency="INR",
            cancellation_policy="45-min grace period; ₹4,200 no-show forfeiture after 20:00 IST.",
            source_type="demo",
            metadata_json={"grace_minutes": 45},
        )
        b3 = Booking(
            trip_id=trip.id,
            kind="hotel",
            provider_name="The St. Regis Mumbai (Demo)",
            provider_reference="STR-9811",
            title="St. Regis Mumbai — Executive Suite Check-In",
            status="confirmed",
            starts_at=_ist(2026, 11, 18, 15, 0),
            ends_at=_ist(2026, 11, 19, 12, 0),
            timezone="Asia/Kolkata",
            origin_name="Lower Parel, Mumbai",
            origin_code="BOM",
            destination_name="Lower Parel, Mumbai",
            destination_code="BOM",
            estimated_price_minor=2800000,
            currency="INR",
            cancellation_policy="Corporate card late-arrival hold guaranteed until 23:59 IST.",
            source_type="demo",
            metadata_json={"hold_until_utc": _ist(2026, 11, 18, 23, 59).isoformat()},
        )
        b4 = Booking(
            trip_id=trip.id,
            kind="activity",
            provider_name="San-Qi Restaurant (Demo)",
            provider_reference="SQ-VIP2",
            title="Client Welcome Dinner at San-Qi (4 Pax)",
            status="confirmed",
            starts_at=_ist(2026, 11, 18, 20, 30),
            ends_at=_ist(2026, 11, 18, 22, 30),
            timezone="Asia/Kolkata",
            origin_name="Four Seasons Worli",
            origin_code="WORLI",
            destination_name="Four Seasons Worli",
            destination_code="WORLI",
            estimated_price_minor=1400000,
            currency="INR",
            cancellation_policy="Kitchen last seating 22:00 IST; VIP table released 20 min after reservation.",
            source_type="demo",
            metadata_json={"grace_minutes": 20},
        )
        b5 = Booking(
            trip_id=trip.id,
            kind="rail",
            provider_name="Indian Railways (Demo)",
            provider_reference="IR-12123",
            title="Deccan Queen Express (CSMT -> Pune)",
            status="confirmed",
            starts_at=_ist(2026, 11, 19, 7, 15),
            ends_at=_ist(2026, 11, 19, 10, 25),
            timezone="Asia/Kolkata",
            origin_name="Mumbai CSMT",
            origin_code="CSMT",
            destination_name="Pune Junction",
            destination_code="PUNE",
            estimated_price_minor=115000,
            currency="INR",
            cancellation_policy="Next-day morning rail departure.",
            source_type="demo",
        )
        db.add_all([b1, b2, b3, b4, b5])
        db.flush()

        d1 = Dependency(
            trip_id=trip.id,
            predecessor_booking_id=b1.id,
            successor_booking_id=b2.id,
            relationship_type="transfer",
            minimum_buffer_minutes=15,
            transfer_duration_minutes=30,
            label="Chauffeur pickup depends on AI-310 landing + 30m baggage claim",
        )
        d2 = Dependency(
            trip_id=trip.id,
            predecessor_booking_id=b2.id,
            successor_booking_id=b3.id,
            relationship_type="check_in",
            minimum_buffer_minutes=10,
            transfer_duration_minutes=0,
            label="Hotel arrival follows airport chauffeur transfer",
        )
        d3 = Dependency(
            trip_id=trip.id,
            predecessor_booking_id=b2.id,
            successor_booking_id=b4.id,
            relationship_type="schedule",
            minimum_buffer_minutes=15,
            transfer_duration_minutes=15,
            label="Welcome dinner depends on Lower Parel arrival & check-in",
        )
        d4 = Dependency(
            trip_id=trip.id,
            predecessor_booking_id=b3.id,
            successor_booking_id=b5.id,
            relationship_type="connection",
            minimum_buffer_minutes=45,
            transfer_duration_minutes=30,
            label="Next-day Pune rail departure follows hotel stay",
        )
        db.add_all([d1, d2, d3, d4])
        db.flush()

        create_initial_revision(db, trip, [b1, b2, b3, b4, b5], actor_id)
        disruption = Disruption(
            trip_id=trip.id,
            booking_id=b1.id,
            type="delay",
            severity="critical",
            status="analyzed",
            occurred_at=_ist(2026, 11, 18, 15, 20),
            estimated_delay_minutes=135,
            description="Air India AI-310 delayed +2h 15m due to late inbound aircraft turn in Delhi (DEL).",
            source_type="demo",
            confidence=0.95,
            source_retrieved_at=datetime.now(timezone.utc),
            created_by=actor_id,
        )
        db.add(disruption)
        db.flush()

        findings = analyze_disruption_impacts(disruption, [b1, b2, b3, b4, b5], [d1, d2, d3, d4], 1)
        db.add_all(findings)
        db.commit()

        generate_recovery_options(
            db,
            trip,
            disruption,
            [b1, b2, b3, b4, b5],
            [d1, d2, d3, d4],
            findings,
        )
        return trip

    if scenario_key == "london_fog":
        trip = Trip(
            tenant_id=tenant_id,
            case_code="#RT-7410",
            traveler_label="David Chen",
            traveler_role="Director Business Development • Horizon Corp",
            traveler_tier="Tier 2",
            traveler_phone="+1 415 882 1099",
            traveler_email="d.chen@horizoncorp.internal",
            emergency_contact="+1 415 882 1000",
            policy_summary="Policy Class B — Up to $1,000 auto-rebook ceiling",
            start_date=date(2026, 11, 19),
            end_date=date(2026, 11, 20),
            display_timezone="Europe/London",
            currency="USD",
            status="active",
            demo_scenario_key="london_fog",
        )
        db.add(trip)
        db.flush()

        b1 = Booking(
            trip_id=trip.id,
            kind="flight",
            provider_name="British Airways (Demo)",
            provider_reference="BA-142",
            title="British Airways BA-142 (LHR -> JFK)",
            status="disrupted",
            starts_at=_utc(2026, 11, 19, 15, 30),
            ends_at=_utc(2026, 11, 19, 23, 15),
            timezone="Europe/London",
            origin_code="LHR",
            destination_code="JFK",
            estimated_price_minor=165000,
            currency="USD",
            cancellation_policy="Standard Business — weather waiver pending.",
            source_type="demo",
        )
        b2 = Booking(
            trip_id=trip.id,
            kind="transfer",
            provider_name="Carey JFK (Demo)",
            provider_reference="CRY-2201",
            title="JFK Airport Transfer to Midtown",
            status="confirmed",
            starts_at=_utc(2026, 11, 20, 0, 10),
            ends_at=_utc(2026, 11, 20, 1, 0),
            timezone="America/New_York",
            origin_code="JFK",
            destination_code="NYC",
            estimated_price_minor=15000,
            currency="USD",
            cancellation_policy="30-min wait grace.",
            source_type="demo",
            metadata_json={"grace_minutes": 30},
        )
        db.add_all([b1, b2])
        db.flush()

        d1 = Dependency(
            trip_id=trip.id,
            predecessor_booking_id=b1.id,
            successor_booking_id=b2.id,
            relationship_type="transfer",
            minimum_buffer_minutes=20,
            transfer_duration_minutes=35,
            label="JFK car pickup depends on BA-142 arrival + customs",
        )
        db.add(d1)
        db.flush()

        create_initial_revision(db, trip, [b1, b2], actor_id)
        disruption = Disruption(
            trip_id=trip.id,
            booking_id=b1.id,
            type="weather",
            severity="high",
            status="analyzed",
            occurred_at=_utc(2026, 11, 19, 14, 15),
            estimated_delay_minutes=45,
            description="Dense fog holding pattern at Heathrow (LHR) delaying BA-142 by +45 min.",
            source_type="demo",
            confidence=0.82,
            source_retrieved_at=datetime.now(timezone.utc),
            created_by=actor_id,
        )
        db.add(disruption)
        db.flush()

        findings = analyze_disruption_impacts(disruption, [b1, b2], [d1], 1)
        db.add_all(findings)
        db.commit()

        generate_recovery_options(db, trip, disruption, [b1, b2], [d1], findings)
        return trip

    # Scenario 3: Resolved case (#RT-6392 Helena Vance)
    trip = Trip(
        tenant_id=tenant_id,
        case_code="#RT-6392",
        traveler_label="Helena Vance",
        traveler_role="Chief Financial Officer • Horizon Corp",
        traveler_tier="VIP Executive",
        traveler_phone="+44 20 7946 0192",
        traveler_email="h.vance@horizoncorp.internal",
        emergency_contact="+44 20 7946 0100",
        policy_summary="Executive Unlimited — Demo fixture itinerary",
        start_date=date(2026, 11, 17),
        end_date=date(2026, 11, 18),
        display_timezone="Asia/Singapore",
        currency="USD",
        status="active",
        demo_scenario_key="singapore_resolved",
    )
    db.add(trip)
    db.flush()

    b1 = Booking(
        trip_id=trip.id,
        kind="flight",
        provider_name="Lufthansa (Demo)",
        provider_reference="LH-400",
        title="Lufthansa LH-400 (FRA -> SIN)",
        status="confirmed",
        starts_at=_utc(2026, 11, 17, 13, 0),
        ends_at=_utc(2026, 11, 18, 1, 0),
        timezone="Asia/Singapore",
        origin_code="FRA",
        destination_code="SIN",
        estimated_price_minor=420000,
        currency="USD",
        source_type="demo",
    )
    b2 = Booking(
        trip_id=trip.id,
        kind="transfer",
        provider_name="Changi VIP Concierge (Demo)",
        provider_reference="SIN-VIP9",
        title="Changi VIP Meet & Transfer",
        status="confirmed",
        starts_at=_utc(2026, 11, 18, 1, 30),
        ends_at=_utc(2026, 11, 18, 2, 15),
        timezone="Asia/Singapore",
        origin_code="SIN",
        destination_code="Marina Bay",
        estimated_price_minor=22000,
        currency="USD",
        source_type="demo",
        metadata_json={"grace_minutes": 45},
    )
    db.add_all([b1, b2])
    db.flush()

    d1 = Dependency(
        trip_id=trip.id,
        predecessor_booking_id=b1.id,
        successor_booking_id=b2.id,
        relationship_type="transfer",
        minimum_buffer_minutes=15,
        transfer_duration_minutes=15,
        label="Changi VIP transfer follows LH-400 arrival",
    )
    db.add(d1)
    db.flush()
    create_initial_revision(db, trip, [b1, b2], actor_id)

    disruption = Disruption(
        trip_id=trip.id,
        booking_id=b1.id,
        type="delay",
        severity="medium",
        status="analyzed",
        occurred_at=_utc(2026, 11, 17, 12, 0),
        estimated_delay_minutes=30,
        description="Terminal gate change & +30m slot hold at Frankfurt (FRA).",
        source_type="demo",
        confidence=0.95,
        created_by=actor_id,
    )
    db.add(disruption)
    db.flush()
    findings = analyze_disruption_impacts(disruption, [b1, b2], [d1], 1)
    db.add_all(findings)
    db.commit()

    res = generate_recovery_options(db, trip, disruption, [b1, b2], [d1], findings)
    if res["options"]:
        admin_user = db.query(User).filter(User.id == actor_id).first()
        if admin_user:
            apply_decision_revision(
                db=db,
                trip=trip,
                disruption=disruption,
                option=res["options"][0],
                actor=admin_user,
                traveler_acknowledged=True,
                notes="Pre-seeded resolved demo case for decision history inspection.",
                idempotency_key="seed-resolved-lh400",
            )
    return trip


def seed_database_if_empty(db: Session) -> None:
    seed_demo_catalog(db)
    if db.query(Tenant).count() > 0:
        return

    tenant = Tenant(
        id="11111111-1111-1111-1111-111111111111",
        name="Horizon Corporate Travel",
        org_type="Travel Management Company (TMC)",
        seat_tier="26 - 100 Triage Specialists (Tier 2)",
        hq_country="IN",
        primary_timezone="Asia/Kolkata",
        auto_sync_iata=True,
        settings={
            "weights": {
                "cost": 35,
                "arrival_time": 45,
                "minimal_connections": 60,
                "comfort_parity": 50,
            }
        },
    )
    db.add(tenant)
    db.flush()

    sarah = User(
        id="22222222-2222-2222-2222-222222222221",
        tenant_id=tenant.id,
        email="sarah.jenkins@horizontravel.com",
        display_name="Sarah Jenkins",
        role="admin",
        password_hash=hash_password("ResolveTrip2026!"),
        email_verified=True,
        phone="+1 (555) 019-2834",
        preferences={
            "currency": "INR",
            "time_format": "24h",
            "sms_alerts": True,
            "slack_webhook": True,
            "digest_emails": False,
        },
    )
    marcus = User(
        id="22222222-2222-2222-2222-222222222222",
        tenant_id=tenant.id,
        email="m.kumar@horizontravel.com",
        display_name="Marcus K.",
        role="manager",
        password_hash=hash_password("ResolveTrip2026!"),
        email_verified=True,
    )
    elena = User(
        id="22222222-2222-2222-2222-222222222223",
        tenant_id=tenant.id,
        email="e.rostova@horizontravel.com",
        display_name="Elena Rostova",
        role="agent",
        password_hash=hash_password("ResolveTrip2026!"),
        email_verified=True,
    )
    db.add_all([sarah, marcus, elena])
    db.flush()

    now = datetime.now(timezone.utc)
    db.add_all(
        [
            ApiToken(
                tenant_id=tenant.id,
                name="Amadeus GDS Fixture Adapter",
                scope="Read-Only Schedule & Catalog Fixture",
                token_prefix="rt_demo_amd_8f9024",
                status="active",
                expires_at=now + timedelta(days=294),
            ),
            ApiToken(
                tenant_id=tenant.id,
                name="Sabre Disruption Fixture Feed",
                scope="Demo Disruption Feed",
                token_prefix="rt_demo_sbr_12a77b",
                status="staging",
                expires_at=now + timedelta(days=61),
            ),
            AuditLog(
                tenant_id=tenant.id,
                actor_name="Sarah Jenkins",
                action_event="Initialized Horizon Corporate Travel workspace with demo fixtures",
                ip_address="127.0.0.1",
                status="Success",
            ),
        ]
    )
    db.commit()

    create_scenario_trip(db, tenant.id, sarah.id, "mumbai_arrival")
    create_scenario_trip(db, tenant.id, sarah.id, "london_fog")
    create_scenario_trip(db, tenant.id, sarah.id, "singapore_resolved")
