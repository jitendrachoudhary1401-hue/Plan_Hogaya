import secrets
from typing import List, Optional

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.identity.models import OrganizationMember, Traveler, User
from app.modules.identity.service import get_active_membership, get_organization_for_member
from app.modules.operations.service import record_audit_event
from app.modules.trips.models import Trip, TripTraveler


def _generate_ref() -> str:
    return f"PH-{secrets.token_hex(3).upper()}"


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
