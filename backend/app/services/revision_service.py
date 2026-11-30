from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.db.models import (
    AuditLog,
    Booking,
    Decision,
    Disruption,
    ItineraryRevision,
    RecoveryOption,
    RevisionBooking,
    Trip,
    User,
)


def snapshot_booking(booking: Booking) -> Dict[str, Any]:
    return {
        "id": booking.id,
        "kind": booking.kind,
        "provider_name": booking.provider_name,
        "provider_reference": booking.provider_reference,
        "title": booking.title,
        "status": booking.status,
        "starts_at": booking.starts_at.isoformat() if booking.starts_at else None,
        "ends_at": booking.ends_at.isoformat() if booking.ends_at else None,
        "timezone": booking.timezone,
        "origin_name": booking.origin_name,
        "origin_code": booking.origin_code,
        "destination_name": booking.destination_name,
        "destination_code": booking.destination_code,
        "estimated_price_minor": booking.estimated_price_minor,
        "currency": booking.currency,
        "cancellation_policy": booking.cancellation_policy,
        "source_type": booking.source_type,
        "metadata": booking.metadata_json or {},
    }


def create_initial_revision(
    db: Session,
    trip: Trip,
    bookings: List[Booking],
    actor_user_id: Optional[str] = None,
    reason: str = "Initial baseline itinerary",
) -> ItineraryRevision:
    rev = ItineraryRevision(
        trip_id=trip.id,
        revision_number=1,
        parent_revision_id=None,
        created_by=actor_user_id,
        reason=reason,
    )
    db.add(rev)
    db.flush()

    for b in bookings:
        db.add(
            RevisionBooking(
                revision_id=rev.id,
                booking_id=b.id,
                snapshot=snapshot_booking(b),
                change_type="initial",
            )
        )
    trip.current_revision_id = rev.id
    return rev


def apply_decision_revision(
    db: Session,
    trip: Trip,
    disruption: Disruption,
    option: RecoveryOption,
    actor: User,
    traveler_acknowledged: bool,
    notes: Optional[str],
    idempotency_key: Optional[str],
) -> Decision:
    """
    Apply a chosen recovery option to a new immutable itinerary revision,
    preserving the original plan and enforcing idempotency.
    """
    if idempotency_key:
        existing = (
            db.query(Decision)
            .filter(Decision.trip_id == trip.id, Decision.idempotency_key == idempotency_key)
            .first()
        )
        if existing:
            return existing

    if option.status == "stale":
        raise ApiError(
            status_code=409,
            code="STALE_RECOVERY_OPTION",
            message="Itinerary changed after these recovery options were generated. Regenerate options first.",
        )

    latest_rev = (
        db.query(ItineraryRevision)
        .filter(ItineraryRevision.trip_id == trip.id)
        .order_by(ItineraryRevision.revision_number.desc())
        .first()
    )
    next_rev_num = (latest_rev.revision_number + 1) if latest_rev else 1

    new_rev = ItineraryRevision(
        trip_id=trip.id,
        revision_number=next_rev_num,
        parent_revision_id=trip.current_revision_id,
        created_by=actor.id,
        reason=f"Applied recovery option '{option.title}' for disruption: {disruption.description}",
    )
    db.add(new_rev)
    db.flush()

    bookings = db.query(Booking).filter(Booking.trip_id == trip.id).all()
    changes_by_orig = {c.original_booking_id: c for c in option.changes if c.original_booking_id}

    for b in bookings:
        ch = changes_by_orig.get(b.id)
        if not ch:
            db.add(
                RevisionBooking(
                    revision_id=new_rev.id,
                    booking_id=b.id,
                    snapshot=snapshot_booking(b),
                    change_type="kept",
                )
            )
            continue

        proposed = ch.proposed_booking or {}
        if ch.action == "cancel":
            b.status = "cancelled"
            change_type = "cancelled"
        elif ch.action == "replace":
            b.status = "confirmed"
            b.title = proposed.get("title", b.title)
            b.provider_name = proposed.get("provider_name", b.provider_name)
            if proposed.get("starts_at"):
                b.starts_at = datetime.fromisoformat(proposed["starts_at"])
            if proposed.get("ends_at"):
                b.ends_at = datetime.fromisoformat(proposed["ends_at"])
            if proposed.get("estimated_price_minor") is not None:
                b.estimated_price_minor = proposed["estimated_price_minor"]
            if proposed.get("cancellation_policy"):
                b.cancellation_policy = proposed["cancellation_policy"]
            change_type = "replaced"
        else:
            b.status = "confirmed"
            b.title = proposed.get("title", b.title)
            b.provider_name = proposed.get("provider_name", b.provider_name)
            if proposed.get("starts_at"):
                b.starts_at = datetime.fromisoformat(proposed["starts_at"])
            if proposed.get("ends_at"):
                b.ends_at = datetime.fromisoformat(proposed["ends_at"])
            if proposed.get("estimated_price_minor") is not None:
                b.estimated_price_minor = proposed["estimated_price_minor"]
            change_type = "modified"

        b.updated_at = datetime.now(timezone.utc)
        db.add(
            RevisionBooking(
                revision_id=new_rev.id,
                booking_id=b.id,
                snapshot=snapshot_booking(b),
                change_type=change_type,
            )
        )

    # Mark selected/rejected options and resolve disruption
    db.query(RecoveryOption).filter(
        RecoveryOption.disruption_id == disruption.id,
        RecoveryOption.id != option.id,
        RecoveryOption.status == "proposed",
    ).update({"status": "rejected"})
    option.status = "selected"
    disruption.status = "resolved"
    trip.current_revision_id = new_rev.id
    trip.status = "completed"
    trip.updated_at = datetime.now(timezone.utc)

    decision = Decision(
        trip_id=trip.id,
        disruption_id=disruption.id,
        recovery_option_id=option.id,
        resulting_revision_id=new_rev.id,
        actor_user_id=actor.id,
        traveler_acknowledged=traveler_acknowledged,
        notes=notes,
        idempotency_key=idempotency_key,
    )
    db.add(decision)
    db.add(
        AuditLog(
            tenant_id=trip.tenant_id,
            actor_name=actor.display_name,
            action_event=f"Applied recovery plan '{option.title}' to trip {trip.case_code} (Rev #{next_rev_num})",
            status="Success",
        )
    )
    db.commit()
    db.refresh(decision)
    return decision
