import secrets
from collections import deque
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.identity.models import OrganizationMember, Traveler, User
from app.modules.identity.service import get_active_membership, get_organization_for_member
from app.modules.operations.service import record_audit_event
from app.modules.trips.models import (
    BookingDependency,
    ItineraryItem,
    ItineraryRevision,
    ItineraryRevisionItem,
    Trip,
    TripTraveler,
)


def _generate_ref() -> str:
    return f"PH-{secrets.token_hex(3).upper()}"


def as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def serialize_item(item: ItineraryItem) -> dict:
    return {
        "id": item.id,
        "trip_id": item.trip_id,
        "booking_id": item.booking_id,
        "item_type": item.item_type,
        "title": item.title,
        "sequence_order": item.sequence_order,
        "scheduled_start_utc": as_utc(item.scheduled_start_utc).isoformat() if item.scheduled_start_utc else None,
        "scheduled_end_utc": as_utc(item.scheduled_end_utc).isoformat() if item.scheduled_end_utc else None,
        "actual_start_utc": as_utc(item.actual_start_utc).isoformat() if item.actual_start_utc else None,
        "actual_end_utc": as_utc(item.actual_end_utc).isoformat() if item.actual_end_utc else None,
        "local_timezone": item.local_timezone,
        "location_name": item.location_name,
        "location_code": item.location_code,
        "latest_feasible_arrival_utc": (
            as_utc(item.latest_feasible_arrival_utc).isoformat() if item.latest_feasible_arrival_utc else None
        ),
        "dependency_status": item.dependency_status,
        "data_provenance": item.data_provenance,
        "metadata": item.metadata_json or {},
    }


def evaluate_dependency_edge(
    edge: BookingDependency,
    pred: ItineraryItem,
    succ: ItineraryItem,
) -> dict:
    pred_end = as_utc(pred.actual_end_utc or pred.scheduled_end_utc)
    succ_start = as_utc(succ.actual_start_utc or succ.scheduled_start_utc)
    transit = edge.estimated_transit_minutes or 0
    required = edge.required_buffer_minutes or 0

    warning: Optional[str] = None
    available_minutes: Optional[int] = None
    slack_minutes: Optional[int] = None

    if not pred_end or not succ_start or not pred.local_timezone or not succ.local_timezone:
        status = "unknown"
        warning = f"Missing schedule timestamp or timezone between '{pred.title}' and '{succ.title}'."
    else:
        available_minutes = int((succ_start - pred_end).total_seconds() // 60)
        slack_minutes = available_minutes - transit
        if slack_minutes < 0:
            status = "infeasible"
            warning = (
                f"Connection infeasible: {pred.title} ends {abs(slack_minutes)}m too late for {succ.title} "
                f"(after {transit}m transit)."
            )
        elif slack_minutes < required:
            status = "tight"
            warning = (
                f"Tight buffer: {slack_minutes}m net buffer is below recommended {required}m "
                f"between {pred.title} and {succ.title}."
            )
        else:
            status = "healthy"

    edge.status = status
    return {
        "id": edge.id,
        "trip_id": edge.trip_id,
        "predecessor_item_id": edge.predecessor_item_id,
        "successor_item_id": edge.successor_item_id,
        "dependency_type": edge.dependency_type,
        "required_buffer_minutes": required,
        "estimated_transit_minutes": transit,
        "available_minutes": available_minutes,
        "net_buffer_minutes": slack_minutes,
        "status": status,
        "notes": edge.notes,
        "warning": warning,
    }


def create_revision_snapshot(
    db: Session,
    *,
    trip: Trip,
    actor_id: Optional[str],
    trigger_type: str,
    summary: str,
    change_overrides: Optional[Dict[str, str]] = None,
) -> ItineraryRevision:
    max_num = (
        db.query(func.max(ItineraryRevision.revision_number))
        .filter(ItineraryRevision.trip_id == trip.id)
        .scalar()
    ) or 0
    rev = ItineraryRevision(
        trip_id=trip.id,
        revision_number=max_num + 1,
        parent_revision_id=trip.current_revision_id,
        trigger_type=trigger_type,
        created_by_user_id=actor_id,
        summary=summary,
    )
    db.add(rev)
    db.flush()

    items = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.trip_id == trip.id)
        .order_by(ItineraryItem.sequence_order)
        .all()
    )
    overrides = change_overrides or {}
    default_change = "initial" if max_num == 0 else "kept"
    for item in items:
        db.add(
            ItineraryRevisionItem(
                revision_id=rev.id,
                itinerary_item_id=item.id,
                change_type=overrides.get(item.id, default_change),
                snapshot=serialize_item(item),
            )
        )

    trip.current_revision_id = rev.id
    db.flush()
    return rev


def create_trip(
    db: Session,
    *,
    creator: User,
    title: str,
    organization_id: Optional[str],
    trip_mode: str,
    origin_city: Optional[str],
    destination_city: Optional[str],
    start_date,
    end_date,
    primary_timezone: str,
    currency: str,
    primary_traveler_name: Optional[str],
    ip_address: Optional[str] = None,
) -> Trip:
    if organization_id:
        org = get_organization_for_member(db, organization_id, creator)
        membership = get_active_membership(db, org.id, creator.id)
        if not membership or membership.role.code == "finance_viewer":
            raise ApiError(403, "INSUFFICIENT_ROLE", "Your organization role cannot create trips.")
        effective_mode = org.org_type if trip_mode == "b2c" else trip_mode
    else:
        effective_mode = "b2c"

    trip = Trip(
        reference_code=_generate_ref(),
        owner_user_id=creator.id,
        organization_id=organization_id,
        title=title.strip(),
        trip_mode=effective_mode,
        origin_city=origin_city,
        destination_city=destination_city,
        start_date=start_date,
        end_date=end_date,
        primary_timezone=primary_timezone,
        currency=currency.upper(),
        status="draft",
    )
    db.add(trip)
    db.flush()

    if primary_traveler_name:
        traveler = Traveler(
            user_id=None if organization_id else creator.id,
            organization_id=organization_id,
            full_name=primary_traveler_name.strip(),
        )
        db.add(traveler)
        db.flush()
    else:
        traveler = db.query(Traveler).filter(Traveler.user_id == creator.id).first()
        if not traveler:
            traveler = Traveler(
                user_id=creator.id,
                organization_id=organization_id,
                full_name=creator.full_name,
                email=creator.email,
            )
            db.add(traveler)
            db.flush()

    db.add(TripTraveler(trip_id=trip.id, traveler_id=traveler.id, is_primary=True))
    create_revision_snapshot(
        db,
        trip=trip,
        actor_id=creator.id,
        trigger_type="initial",
        summary="Revision #1 baseline initialized",
    )
    record_audit_event(
        db,
        entity_type="trip",
        entity_id=trip.id,
        action="trip.created",
        actor_user_id=creator.id,
        organization_id=organization_id,
        metadata={"reference_code": trip.reference_code, "trip_mode": effective_mode},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(trip)
    return trip


def list_trips_for_user(db: Session, user: User, organization_id: Optional[str] = None) -> List[Trip]:
    if organization_id:
        get_organization_for_member(db, organization_id, user)
        return (
            db.query(Trip)
            .filter(Trip.organization_id == organization_id)
            .order_by(Trip.created_at.desc())
            .all()
        )

    org_ids = [
        m.organization_id
        for m in db.query(OrganizationMember)
        .filter(OrganizationMember.user_id == user.id, OrganizationMember.status == "active")
        .all()
    ]
    if org_ids:
        return (
            db.query(Trip)
            .filter(
                or_(
                    (Trip.owner_user_id == user.id) & (Trip.organization_id.is_(None)),
                    Trip.organization_id.in_(org_ids),
                )
            )
            .order_by(Trip.created_at.desc())
            .all()
        )
    return (
        db.query(Trip)
        .filter(Trip.owner_user_id == user.id, Trip.organization_id.is_(None))
        .order_by(Trip.created_at.desc())
        .all()
    )


def get_trip_for_user(db: Session, trip_id: str, user: User) -> Trip:
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise ApiError(404, "TRIP_NOT_FOUND", "Trip not found.")

    if trip.organization_id:
        membership = get_active_membership(db, trip.organization_id, user.id)
        if not membership:
            raise ApiError(404, "TRIP_NOT_FOUND", "Trip not found.")
        return trip

    if trip.owner_user_id != user.id:
        raise ApiError(404, "TRIP_NOT_FOUND", "Trip not found.")
    return trip


def _creates_cycle(db: Session, trip_id: str, pred_id: str, succ_id: str) -> bool:
    edges = db.query(BookingDependency).filter(BookingDependency.trip_id == trip_id).all()
    adj: Dict[str, List[str]] = {}
    for e in edges:
        adj.setdefault(e.predecessor_item_id, []).append(e.successor_item_id)

    visited = set()
    queue = deque([succ_id])
    while queue:
        cur = queue.popleft()
        if cur == pred_id:
            return True
        if cur in visited:
            continue
        visited.add(cur)
        for nxt in adj.get(cur, []):
            queue.append(nxt)
    return False


def add_booking_dependency(
    db: Session,
    *,
    trip: Trip,
    actor: User,
    predecessor_item_id: str,
    successor_item_id: str,
    dependency_type: str = "connection",
    required_buffer_minutes: int = 30,
    estimated_transit_minutes: Optional[int] = 15,
    notes: Optional[str] = None,
    commit: bool = True,
) -> dict:
    if predecessor_item_id == successor_item_id:
        raise ApiError(422, "SELF_DEPENDENCY_NOT_ALLOWED", "An itinerary item cannot depend on itself.")

    pred = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.id == predecessor_item_id, ItineraryItem.trip_id == trip.id)
        .first()
    )
    succ = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.id == successor_item_id, ItineraryItem.trip_id == trip.id)
        .first()
    )
    if not pred or not succ:
        raise ApiError(404, "ITINERARY_ITEM_NOT_FOUND", "Both itinerary items must belong to this trip.")

    if _creates_cycle(db, trip.id, predecessor_item_id, successor_item_id):
        raise ApiError(
            422,
            "DEPENDENCY_CYCLE_DETECTED",
            "Linking these items would create a circular dependency.",
        )

    existing = (
        db.query(BookingDependency)
        .filter(
            BookingDependency.trip_id == trip.id,
            BookingDependency.predecessor_item_id == predecessor_item_id,
            BookingDependency.successor_item_id == successor_item_id,
            BookingDependency.dependency_type == dependency_type,
        )
        .first()
    )
    if existing:
        raise ApiError(409, "DEPENDENCY_ALREADY_EXISTS", "This dependency link already exists.")

    edge = BookingDependency(
        trip_id=trip.id,
        predecessor_item_id=predecessor_item_id,
        successor_item_id=successor_item_id,
        dependency_type=dependency_type,
        required_buffer_minutes=required_buffer_minutes,
        estimated_transit_minutes=estimated_transit_minutes,
        notes=notes,
    )
    evaluated = evaluate_dependency_edge(edge, pred, succ)
    db.add(edge)
    db.flush()

    record_audit_event(
        db,
        entity_type="booking_dependency",
        entity_id=edge.id,
        action="trip.dependency_linked",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"predecessor": pred.id, "successor": succ.id, "status": evaluated["status"]},
    )
    if commit:
        db.commit()
    return evaluated


def add_itinerary_item(
    db: Session,
    *,
    trip: Trip,
    actor: User,
    item_type: str,
    title: str,
    sequence_order: Optional[int] = None,
    scheduled_start_utc: Optional[datetime] = None,
    scheduled_end_utc: Optional[datetime] = None,
    local_timezone: Optional[str] = "Asia/Kolkata",
    location_name: Optional[str] = None,
    location_code: Optional[str] = None,
    data_provenance: str = "MANUAL",
    metadata: Optional[Dict[str, Any]] = None,
    booking_id: Optional[str] = None,
    connect_from_item_id: Optional[str] = None,
    dependency_type: str = "connection",
    required_buffer_minutes: int = 30,
    estimated_transit_minutes: int = 15,
    create_revision: bool = True,
    commit: bool = True,
) -> ItineraryItem:
    if sequence_order is None:
        max_seq = (
            db.query(func.max(ItineraryItem.sequence_order))
            .filter(ItineraryItem.trip_id == trip.id)
            .scalar()
        ) or 0
        sequence_order = max_seq + 1

    missing_time_or_tz = not scheduled_start_utc or not scheduled_end_utc or not local_timezone
    dep_status = "NEEDS_VERIFICATION" if missing_time_or_tz else "SAFE"

    item = ItineraryItem(
        trip_id=trip.id,
        booking_id=booking_id,
        item_type=item_type,
        title=title.strip(),
        sequence_order=sequence_order,
        scheduled_start_utc=as_utc(scheduled_start_utc),
        scheduled_end_utc=as_utc(scheduled_end_utc),
        local_timezone=local_timezone,
        location_name=location_name,
        location_code=location_code,
        dependency_status=dep_status,
        data_provenance=data_provenance,
        metadata_json=metadata or {},
    )
    db.add(item)
    db.flush()

    if connect_from_item_id:
        add_booking_dependency(
            db,
            trip=trip,
            actor=actor,
            predecessor_item_id=connect_from_item_id,
            successor_item_id=item.id,
            dependency_type=dependency_type,
            required_buffer_minutes=required_buffer_minutes,
            estimated_transit_minutes=estimated_transit_minutes,
            commit=False,
        )

    if trip.status == "draft":
        trip.status = "active"

    if create_revision:
        create_revision_snapshot(
            db,
            trip=trip,
            actor_id=actor.id,
            trigger_type="booking_added" if booking_id else "manual_edit",
            summary=f"Added {item.item_type}: {item.title}",
            change_overrides={item.id: "added"},
        )

    if commit:
        db.commit()
        db.refresh(item)
    return item


def update_itinerary_item(
    db: Session,
    *,
    trip: Trip,
    item_id: str,
    actor: User,
    updates: Dict[str, Any],
) -> ItineraryItem:
    item = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.id == item_id, ItineraryItem.trip_id == trip.id)
        .first()
    )
    if not item:
        raise ApiError(404, "ITINERARY_ITEM_NOT_FOUND", "Itinerary item not found.")

    for field in ("title", "local_timezone", "location_name", "location_code", "sequence_order"):
        if updates.get(field) is not None:
            setattr(item, field, updates[field])
    if "scheduled_start_utc" in updates and updates["scheduled_start_utc"] is not None:
        item.scheduled_start_utc = as_utc(updates["scheduled_start_utc"])
    if "scheduled_end_utc" in updates and updates["scheduled_end_utc"] is not None:
        item.scheduled_end_utc = as_utc(updates["scheduled_end_utc"])

    if not item.scheduled_start_utc or not item.scheduled_end_utc or not item.local_timezone:
        item.dependency_status = "NEEDS_VERIFICATION"
    elif item.dependency_status == "NEEDS_VERIFICATION":
        item.dependency_status = "SAFE"

    create_revision_snapshot(
        db,
        trip=trip,
        actor_id=actor.id,
        trigger_type="manual_edit",
        summary=f"Updated {item.item_type}: {item.title}",
        change_overrides={item.id: "modified"},
    )
    db.commit()
    db.refresh(item)
    return item


def delete_itinerary_item(db: Session, *, trip: Trip, item_id: str, actor: User) -> None:
    item = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.id == item_id, ItineraryItem.trip_id == trip.id)
        .first()
    )
    if not item:
        raise ApiError(404, "ITINERARY_ITEM_NOT_FOUND", "Itinerary item not found.")
    title = item.title
    db.delete(item)
    db.flush()
    create_revision_snapshot(
        db,
        trip=trip,
        actor_id=actor.id,
        trigger_type="manual_edit",
        summary=f"Removed itinerary leg: {title}",
    )
    db.commit()


def get_trip_graph(db: Session, trip: Trip) -> dict:
    items = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.trip_id == trip.id)
        .order_by(ItineraryItem.sequence_order, ItineraryItem.scheduled_start_utc)
        .all()
    )
    item_map = {it.id: it for it in items}
    edges = db.query(BookingDependency).filter(BookingDependency.trip_id == trip.id).all()

    evaluated_edges = []
    warnings: List[str] = []
    missing_data_flags: List[dict] = []

    for it in items:
        missing_fields = []
        if not it.scheduled_start_utc:
            missing_fields.append("scheduled_start_utc")
        if not it.scheduled_end_utc:
            missing_fields.append("scheduled_end_utc")
        if not it.local_timezone:
            missing_fields.append("local_timezone")
        if missing_fields:
            it.dependency_status = "NEEDS_VERIFICATION"
            missing_data_flags.append(
                {
                    "item_id": it.id,
                    "title": it.title,
                    "missing_fields": missing_fields,
                    "status": "NEEDS_VERIFICATION",
                }
            )

    for edge in edges:
        pred = item_map.get(edge.predecessor_item_id)
        succ = item_map.get(edge.successor_item_id)
        if not pred or not succ:
            continue
        ev = evaluate_dependency_edge(edge, pred, succ)
        evaluated_edges.append(ev)
        if ev["warning"]:
            warnings.append(ev["warning"])

    if trip.status == "disrupted" or any(it.dependency_status == "DIRECT" for it in items):
        health = "DISRUPTED"
    elif any(e["status"] == "infeasible" for e in evaluated_edges) or any(
        it.dependency_status in ("DOWNSTREAM", "AT_RISK") for it in items
    ):
        health = "AT_RISK"
    elif any(e["status"] == "tight" for e in evaluated_edges):
        health = "WATCH"
    elif missing_data_flags:
        health = "NEEDS_VERIFICATION"
    else:
        health = "HEALTHY"

    revisions_count = (
        db.query(func.count(ItineraryRevision.id))
        .filter(ItineraryRevision.trip_id == trip.id)
        .scalar()
    ) or 0

    return {
        "trip_id": trip.id,
        "journey_health": health,
        "items": [serialize_item(it) for it in items],
        "edges": evaluated_edges,
        "warnings": warnings,
        "missing_data_flags": missing_data_flags,
        "revisions_count": revisions_count,
    }


def list_trip_revisions(db: Session, trip: Trip) -> List[dict]:
    revisions = (
        db.query(ItineraryRevision)
        .filter(ItineraryRevision.trip_id == trip.id)
        .order_by(ItineraryRevision.revision_number.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "revision_number": r.revision_number,
            "parent_revision_id": r.parent_revision_id,
            "trigger_type": r.trigger_type,
            "summary": r.summary,
            "created_at": as_utc(r.created_at).isoformat() if r.created_at else None,
            "items": [
                {
                    "id": ri.id,
                    "itinerary_item_id": ri.itinerary_item_id,
                    "change_type": ri.change_type,
                    "snapshot": ri.snapshot,
                }
                for ri in r.items
            ],
        }
        for r in revisions
    ]
