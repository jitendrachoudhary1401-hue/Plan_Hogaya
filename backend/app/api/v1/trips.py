import secrets
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.errors import ApiError
from app.db.base import get_db
from app.db.models import (
    AuditLog,
    Booking,
    Decision,
    Dependency,
    Disruption,
    ImpactFinding,
    ItineraryRevision,
    RecoveryOption,
    Tenant,
    Trip,
    User,
)
from app.schemas import (
    BookingCreate,
    BookingUpdate,
    DecisionApplyRequest,
    DependencyCreate,
    DisruptionCreate,
    ManualReviewRequest,
    RecoveryOptionsGenerateRequest,
    TripCreate,
)
from app.services.impact_engine import (
    analyze_disruption_impacts,
    compute_schedule_warnings,
    would_create_cycle,
)
from app.services.recovery_planner import generate_recovery_options
from app.services.revision_service import apply_decision_revision, create_initial_revision

router = APIRouter(prefix="/trips", tags=["trips"])


def _get_tenant_trip(db: Session, trip_id: str, tenant_id: str) -> Trip:
    trip = db.query(Trip).filter(Trip.id == trip_id, Trip.tenant_id == tenant_id).first()
    if not trip:
        raise ApiError(404, "TRIP_NOT_FOUND", f"Trip '{trip_id}' not found in your organization.")
    return trip


def _mark_options_stale(db: Session, trip_id: str) -> None:
    db.query(RecoveryOption).filter(
        RecoveryOption.trip_id == trip_id,
        RecoveryOption.status == "proposed",
    ).update({"status": "stale"})


def _serialize_booking(b: Booking) -> dict:
    return {
        "id": b.id,
        "trip_id": b.trip_id,
        "kind": b.kind,
        "provider_name": b.provider_name,
        "provider_reference": b.provider_reference,
        "title": b.title,
        "status": b.status,
        "starts_at": b.starts_at.isoformat() if b.starts_at else None,
        "ends_at": b.ends_at.isoformat() if b.ends_at else None,
        "timezone": b.timezone,
        "origin_name": b.origin_name,
        "origin_code": b.origin_code,
        "destination_name": b.destination_name,
        "destination_code": b.destination_code,
        "estimated_price_minor": b.estimated_price_minor,
        "currency": b.currency,
        "cancellation_policy": b.cancellation_policy,
        "refund_terms": b.refund_terms or {},
        "source_type": b.source_type,
        "source_retrieved_at": b.source_retrieved_at.isoformat() if b.source_retrieved_at else None,
        "metadata": b.metadata_json or {},
    }


def _serialize_option(opt: RecoveryOption) -> dict:
    return {
        "id": opt.id,
        "trip_id": opt.trip_id,
        "disruption_id": opt.disruption_id,
        "based_on_revision_id": opt.based_on_revision_id,
        "rank": opt.rank,
        "title": opt.title,
        "summary": opt.summary,
        "estimated_extra_cost_minor": opt.estimated_extra_cost_minor,
        "currency": opt.currency,
        "estimated_delay_minutes": opt.estimated_delay_minutes,
        "convenience_score": opt.convenience_score,
        "affected_booking_count": opt.affected_booking_count,
        "policy_impact": opt.policy_impact,
        "score_components": opt.score_components or {},
        "assumptions": opt.assumptions or [],
        "needs_verification": opt.needs_verification,
        "status": opt.status,
        "created_at": opt.created_at.isoformat(),
        "changes": [
            {
                "id": ch.id,
                "action": ch.action,
                "original_booking_id": ch.original_booking_id,
                "alternative_inventory_id": ch.alternative_inventory_id,
                "proposed_booking": ch.proposed_booking or {},
                "cost_delta_minor": ch.cost_delta_minor,
                "refund_estimate_minor": ch.refund_estimate_minor,
                "currency": ch.currency,
                "reason": ch.reason,
            }
            for ch in opt.changes
        ],
    }


@router.get("")
def list_trips(
    status: Optional[str] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Trip).filter(Trip.tenant_id == user.tenant_id)
    if status:
        q = q.filter(Trip.status == status)
    trips = q.order_by(Trip.created_at.desc()).all()

    result = []
    for t in trips:
        disruptions = (
            db.query(Disruption)
            .filter(Disruption.trip_id == t.id)
            .order_by(Disruption.created_at.desc())
            .all()
        )
        bookings = db.query(Booking).filter(Booking.trip_id == t.id).all()
        deps = db.query(Dependency).filter(Dependency.trip_id == t.id).all()
        warnings = compute_schedule_warnings(bookings, deps)
        latest_disruption = disruptions[0] if disruptions else None
        result.append(
            {
                "id": t.id,
                "case_code": t.case_code,
                "traveler_label": t.traveler_label,
                "traveler_role": t.traveler_role,
                "traveler_tier": t.traveler_tier,
                "start_date": t.start_date.isoformat(),
                "end_date": t.end_date.isoformat(),
                "display_timezone": t.display_timezone,
                "currency": t.currency,
                "status": t.status,
                "demo_scenario_key": t.demo_scenario_key,
                "booking_count": len(bookings),
                "warning_count": len(warnings),
                "latest_disruption": (
                    {
                        "id": latest_disruption.id,
                        "type": latest_disruption.type,
                        "severity": latest_disruption.severity,
                        "status": latest_disruption.status,
                        "estimated_delay_minutes": latest_disruption.estimated_delay_minutes,
                        "description": latest_disruption.description,
                    }
                    if latest_disruption
                    else None
                ),
            }
        )
    return {"trips": result}


@router.post("", status_code=201)
def create_trip(
    payload: TripCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.end_date < payload.start_date:
        raise ApiError(422, "INVALID_DATE_RANGE", "Trip end_date cannot precede start_date.")

    case_code = payload.case_code or f"#RT-{secrets.randbelow(9000) + 1000}"
    trip = Trip(
        tenant_id=user.tenant_id,
        case_code=case_code,
        traveler_label=payload.traveler_label,
        traveler_role=payload.traveler_role,
        traveler_tier=payload.traveler_tier,
        traveler_phone=payload.traveler_phone,
        traveler_email=payload.traveler_email,
        emergency_contact=payload.emergency_contact,
        policy_summary=payload.policy_summary,
        start_date=payload.start_date,
        end_date=payload.end_date,
        display_timezone=payload.display_timezone,
        currency=payload.currency.upper(),
        status="active",
    )
    db.add(trip)
    db.flush()

    created_bookings: List[Booking] = []
    for b_in in payload.bookings:
        b = Booking(
            trip_id=trip.id,
            kind=b_in.kind,
            provider_name=b_in.provider_name,
            provider_reference=b_in.provider_reference,
            title=b_in.title,
            status=b_in.status,
            starts_at=b_in.starts_at,
            ends_at=b_in.ends_at,
            timezone=b_in.timezone,
            origin_name=b_in.origin_name,
            origin_code=b_in.origin_code,
            destination_name=b_in.destination_name,
            destination_code=b_in.destination_code,
            estimated_price_minor=b_in.estimated_price_minor,
            currency=(b_in.currency or trip.currency).upper(),
            cancellation_policy=b_in.cancellation_policy,
            refund_terms=b_in.refund_terms,
            source_type=b_in.source_type,
            metadata_json=b_in.metadata,
        )
        db.add(b)
        created_bookings.append(b)
    db.flush()

    create_initial_revision(db, trip, created_bookings, user.id)
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Created trip {trip.case_code} for {trip.traveler_label}",
            status="Success",
        )
    )
    db.commit()
    db.refresh(trip)
    return {"trip": {"id": trip.id, "case_code": trip.case_code, "current_revision_id": trip.current_revision_id}}


@router.get("/{trip_id}")
def get_trip_detail(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    bookings = (
        db.query(Booking)
        .filter(Booking.trip_id == trip.id)
        .order_by(Booking.starts_at.asc().nulls_last())
        .all()
    )
    deps = db.query(Dependency).filter(Dependency.trip_id == trip.id).all()
    disruptions = (
        db.query(Disruption)
        .filter(Disruption.trip_id == trip.id)
        .order_by(Disruption.created_at.desc())
        .all()
    )
    revisions = (
        db.query(ItineraryRevision)
        .filter(ItineraryRevision.trip_id == trip.id)
        .order_by(ItineraryRevision.revision_number.asc())
        .all()
    )
    decisions = (
        db.query(Decision)
        .filter(Decision.trip_id == trip.id)
        .order_by(Decision.created_at.desc())
        .all()
    )

    warnings = compute_schedule_warnings(bookings, deps)

    serialized_disruptions = []
    for d in disruptions:
        findings = (
            db.query(ImpactFinding)
            .filter(ImpactFinding.disruption_id == d.id)
            .all()
        )
        options = (
            db.query(RecoveryOption)
            .filter(RecoveryOption.disruption_id == d.id)
            .order_by(RecoveryOption.rank.asc())
            .all()
        )
        serialized_disruptions.append(
            {
                "id": d.id,
                "booking_id": d.booking_id,
                "type": d.type,
                "severity": d.severity,
                "status": d.status,
                "occurred_at": d.occurred_at.isoformat() if d.occurred_at else None,
                "estimated_delay_minutes": d.estimated_delay_minutes,
                "description": d.description,
                "source_type": d.source_type,
                "confidence": d.confidence,
                "source_retrieved_at": d.source_retrieved_at.isoformat() if d.source_retrieved_at else None,
                "created_at": d.created_at.isoformat(),
                "findings": [
                    {
                        "id": f.id,
                        "booking_id": f.booking_id,
                        "impact_type": f.impact_type,
                        "severity": f.severity,
                        "reason": f.reason,
                        "dependency_path": f.dependency_path or [],
                        "evidence": f.evidence or {},
                    }
                    for f in findings
                ],
                "recovery_options": [_serialize_option(o) for o in options],
            }
        )

    return {
        "trip": {
            "id": trip.id,
            "case_code": trip.case_code,
            "traveler_label": trip.traveler_label,
            "traveler_role": trip.traveler_role,
            "traveler_tier": trip.traveler_tier,
            "traveler_phone": trip.traveler_phone,
            "traveler_email": trip.traveler_email,
            "emergency_contact": trip.emergency_contact,
            "policy_summary": trip.policy_summary,
            "start_date": trip.start_date.isoformat(),
            "end_date": trip.end_date.isoformat(),
            "display_timezone": trip.display_timezone,
            "currency": trip.currency,
            "status": trip.status,
            "current_revision_id": trip.current_revision_id,
            "demo_scenario_key": trip.demo_scenario_key,
        },
        "bookings": [_serialize_booking(b) for b in bookings],
        "dependencies": [
            {
                "id": dep.id,
                "predecessor_booking_id": dep.predecessor_booking_id,
                "successor_booking_id": dep.successor_booking_id,
                "relationship_type": dep.relationship_type,
                "minimum_buffer_minutes": dep.minimum_buffer_minutes,
                "transfer_duration_minutes": dep.transfer_duration_minutes,
                "label": dep.label,
            }
            for dep in deps
        ],
        "warnings": warnings,
        "disruptions": serialized_disruptions,
        "revisions": [
            {
                "id": r.id,
                "revision_number": r.revision_number,
                "parent_revision_id": r.parent_revision_id,
                "reason": r.reason,
                "created_at": r.created_at.isoformat(),
                "bookings": [
                    {
                        "booking_id": rb.booking_id,
                        "change_type": rb.change_type,
                        "snapshot": rb.snapshot,
                    }
                    for rb in r.snapshots
                ],
            }
            for r in revisions
        ],
        "decisions": [
            {
                "id": dec.id,
                "disruption_id": dec.disruption_id,
                "recovery_option_id": dec.recovery_option_id,
                "resulting_revision_id": dec.resulting_revision_id,
                "actor_user_id": dec.actor_user_id,
                "traveler_acknowledged": dec.traveler_acknowledged,
                "notes": dec.notes,
                "created_at": dec.created_at.isoformat(),
            }
            for dec in decisions
        ],
    }


@router.post("/{trip_id}/bookings", status_code=201)
def add_booking(
    trip_id: str,
    payload: BookingCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    if payload.starts_at and payload.ends_at and payload.ends_at < payload.starts_at:
        raise ApiError(422, "INVALID_BOOKING_TIMES", "Booking end time cannot be earlier than start time.")

    b = Booking(
        trip_id=trip.id,
        kind=payload.kind,
        provider_name=payload.provider_name,
        provider_reference=payload.provider_reference,
        title=payload.title,
        status=payload.status,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        timezone=payload.timezone or trip.display_timezone,
        origin_name=payload.origin_name,
        origin_code=payload.origin_code,
        destination_name=payload.destination_name,
        destination_code=payload.destination_code,
        estimated_price_minor=payload.estimated_price_minor,
        currency=(payload.currency or trip.currency).upper(),
        cancellation_policy=payload.cancellation_policy,
        refund_terms=payload.refund_terms,
        source_type=payload.source_type,
        metadata_json=payload.metadata,
    )
    db.add(b)
    _mark_options_stale(db, trip.id)
    db.commit()
    db.refresh(b)
    return {"booking": _serialize_booking(b)}


@router.patch("/{trip_id}/bookings/{booking_id}")
def update_booking(
    trip_id: str,
    booking_id: str,
    payload: BookingUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    b = db.query(Booking).filter(Booking.id == booking_id, Booking.trip_id == trip.id).first()
    if not b:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found in this trip.")

    updates = payload.model_dump(exclude_none=True)
    if "metadata" in updates:
        b.metadata_json = updates.pop("metadata")
    for k, v in updates.items():
        setattr(b, k, v)
    b.updated_at = datetime.now(timezone.utc)
    if b.starts_at and b.ends_at and b.ends_at < b.starts_at:
        raise ApiError(422, "INVALID_BOOKING_TIMES", "Booking end time cannot be earlier than start time.")

    _mark_options_stale(db, trip.id)
    db.commit()
    db.refresh(b)
    return {"booking": _serialize_booking(b)}


@router.delete("/{trip_id}/bookings/{booking_id}")
def delete_booking(
    trip_id: str,
    booking_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    b = db.query(Booking).filter(Booking.id == booking_id, Booking.trip_id == trip.id).first()
    if not b:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found in this trip.")
    db.delete(b)
    _mark_options_stale(db, trip.id)
    db.commit()
    return {"deleted": True, "booking_id": booking_id}


@router.post("/{trip_id}/dependencies", status_code=201)
def add_dependency(
    trip_id: str,
    payload: DependencyCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    pred = (
        db.query(Booking)
        .filter(Booking.id == payload.predecessor_booking_id, Booking.trip_id == trip.id)
        .first()
    )
    succ = (
        db.query(Booking)
        .filter(Booking.id == payload.successor_booking_id, Booking.trip_id == trip.id)
        .first()
    )
    if not pred or not succ:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Both bookings must belong to this trip.")

    existing = db.query(Dependency).filter(Dependency.trip_id == trip.id).all()
    if would_create_cycle(existing, pred.id, succ.id):
        raise ApiError(
            422,
            "DEPENDENCY_CYCLE_DETECTED",
            "Cannot link bookings: self-links and dependency cycles are prohibited.",
        )

    for e in existing:
        if (
            e.predecessor_booking_id == pred.id
            and e.successor_booking_id == succ.id
            and e.relationship_type == payload.relationship_type
        ):
            raise ApiError(409, "DUPLICATE_DEPENDENCY", "This dependency link already exists.")

    dep = Dependency(
        trip_id=trip.id,
        predecessor_booking_id=pred.id,
        successor_booking_id=succ.id,
        relationship_type=payload.relationship_type,
        minimum_buffer_minutes=payload.minimum_buffer_minutes,
        transfer_duration_minutes=payload.transfer_duration_minutes,
        label=payload.label,
    )
    db.add(dep)
    _mark_options_stale(db, trip.id)
    db.commit()
    db.refresh(dep)
    return {
        "dependency": {
            "id": dep.id,
            "predecessor_booking_id": dep.predecessor_booking_id,
            "successor_booking_id": dep.successor_booking_id,
            "relationship_type": dep.relationship_type,
            "minimum_buffer_minutes": dep.minimum_buffer_minutes,
            "transfer_duration_minutes": dep.transfer_duration_minutes,
            "label": dep.label,
        }
    }


@router.delete("/{trip_id}/dependencies/{dep_id}")
def delete_dependency(
    trip_id: str,
    dep_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    dep = db.query(Dependency).filter(Dependency.id == dep_id, Dependency.trip_id == trip.id).first()
    if not dep:
        raise ApiError(404, "DEPENDENCY_NOT_FOUND", "Dependency edge not found.")
    db.delete(dep)
    _mark_options_stale(db, trip.id)
    db.commit()
    return {"deleted": True, "dependency_id": dep_id}


@router.post("/{trip_id}/disruptions", status_code=201)
def report_disruption(
    trip_id: str,
    payload: DisruptionCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    bookings = db.query(Booking).filter(Booking.trip_id == trip.id).all()
    deps = db.query(Dependency).filter(Dependency.trip_id == trip.id).all()

    if payload.booking_id:
        target = next((b for b in bookings if b.id == payload.booking_id), None)
        if not target:
            raise ApiError(404, "BOOKING_NOT_FOUND", "Affected booking does not belong to this trip.")
        target.status = "cancelled" if payload.type in ("cancellation", "hotel_cancelled", "activity_cancelled") else "disrupted"

    disruption = Disruption(
        trip_id=trip.id,
        booking_id=payload.booking_id,
        type=payload.type,
        severity=payload.severity,
        status="analyzed",
        occurred_at=payload.occurred_at or datetime.now(timezone.utc),
        estimated_delay_minutes=payload.estimated_delay_minutes,
        description=payload.description,
        source_type=payload.source_type,
        confidence=payload.confidence,
        source_retrieved_at=datetime.now(timezone.utc),
        created_by=user.id,
    )
    db.add(disruption)
    db.flush()

    findings = analyze_disruption_impacts(disruption, bookings, deps, analysis_revision=1)
    db.add_all(findings)
    trip.status = "active"
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Reported {payload.type} disruption on {trip.case_code} ({len(findings)} impact findings)",
            status="Success",
        )
    )
    db.commit()
    db.refresh(disruption)

    return {
        "disruption": {
            "id": disruption.id,
            "booking_id": disruption.booking_id,
            "type": disruption.type,
            "severity": disruption.severity,
            "status": disruption.status,
            "estimated_delay_minutes": disruption.estimated_delay_minutes,
            "description": disruption.description,
            "source_type": disruption.source_type,
            "confidence": disruption.confidence,
        },
        "findings": [
            {
                "id": f.id,
                "booking_id": f.booking_id,
                "impact_type": f.impact_type,
                "severity": f.severity,
                "reason": f.reason,
                "dependency_path": f.dependency_path or [],
                "evidence": f.evidence or {},
            }
            for f in findings
        ],
    }


@router.post("/{trip_id}/recovery-options")
def create_recovery_options(
    trip_id: str,
    payload: RecoveryOptionsGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    disruption = (
        db.query(Disruption)
        .filter(Disruption.id == payload.disruption_id, Disruption.trip_id == trip.id)
        .first()
    )
    if not disruption:
        raise ApiError(404, "DISRUPTION_NOT_FOUND", "Disruption not found for this trip.")

    bookings = db.query(Booking).filter(Booking.trip_id == trip.id).all()
    deps = db.query(Dependency).filter(Dependency.trip_id == trip.id).all()
    findings = db.query(ImpactFinding).filter(ImpactFinding.disruption_id == disruption.id).all()
    tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
    weights = (tenant.settings or {}).get("weights") if tenant else None

    result = generate_recovery_options(
        db=db,
        trip=trip,
        disruption=disruption,
        bookings=bookings,
        dependencies=deps,
        findings=findings,
        weights_config=weights,
        max_extra_cost_minor=payload.max_extra_cost_minor,
        avoid_cancellations=payload.avoid_cancellations,
        sort_by=payload.sort_by,
    )
    return {
        "status": result["status"],
        "data_status": result["data_status"],
        "rejected_reasons": result["rejected_reasons"],
        "recovery_options": [_serialize_option(o) for o in result["options"]],
    }


@router.post("/{trip_id}/recovery-options/{option_id}/dismiss")
def dismiss_recovery_option(
    trip_id: str,
    option_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    opt = (
        db.query(RecoveryOption)
        .filter(RecoveryOption.id == option_id, RecoveryOption.trip_id == trip.id)
        .first()
    )
    if not opt:
        raise ApiError(404, "OPTION_NOT_FOUND", "Recovery option not found.")
    opt.status = "dismissed"
    db.commit()
    return {"dismissed": True, "option_id": option_id}


@router.post("/{trip_id}/decisions", status_code=201)
def apply_decision(
    trip_id: str,
    payload: DecisionApplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    disruption = (
        db.query(Disruption)
        .filter(Disruption.id == payload.disruption_id, Disruption.trip_id == trip.id)
        .first()
    )
    if not disruption:
        raise ApiError(404, "DISRUPTION_NOT_FOUND", "Disruption not found.")

    option = (
        db.query(RecoveryOption)
        .filter(
            RecoveryOption.id == payload.recovery_option_id,
            RecoveryOption.trip_id == trip.id,
            RecoveryOption.disruption_id == disruption.id,
        )
        .first()
    )
    if not option:
        raise ApiError(404, "OPTION_NOT_FOUND", "Recovery option not found for this disruption.")

    decision = apply_decision_revision(
        db=db,
        trip=trip,
        disruption=disruption,
        option=option,
        actor=user,
        traveler_acknowledged=payload.traveler_acknowledged,
        notes=payload.notes,
        idempotency_key=payload.idempotency_key,
    )
    return {
        "decision": {
            "id": decision.id,
            "trip_id": decision.trip_id,
            "disruption_id": decision.disruption_id,
            "recovery_option_id": decision.recovery_option_id,
            "resulting_revision_id": decision.resulting_revision_id,
            "traveler_acknowledged": decision.traveler_acknowledged,
            "notes": decision.notes,
            "created_at": decision.created_at.isoformat(),
        },
        "note": "Applied to working itinerary revision only. No external provider booking/cancellation was executed.",
    }


@router.post("/{trip_id}/manual-review")
def mark_manual_review(
    trip_id: str,
    payload: ManualReviewRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_tenant_trip(db, trip_id, user.tenant_id)
    trip.status = "manual_review"
    if payload.disruption_id:
        d = (
            db.query(Disruption)
            .filter(Disruption.id == payload.disruption_id, Disruption.trip_id == trip.id)
            .first()
        )
        if d:
            d.status = "manual_review"
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Escalated trip {trip.case_code} for manual support review: {payload.reason}",
            status="Manual Review",
        )
    )
    db.commit()
    return {"trip_id": trip.id, "status": trip.status, "reason": payload.reason}
