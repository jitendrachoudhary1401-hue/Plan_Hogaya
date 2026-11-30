from typing import Optional
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.identity.models import Traveler, User
from app.modules.identity.service import get_current_user
from app.modules.trips.models import Trip
from app.modules.trips.schemas import TripCreateRequest
from app.modules.trips.service import create_trip, get_trip_for_user, list_trips_for_user

router = APIRouter(prefix="/trips", tags=["trips"])


def _serialize_trip(trip: Trip, db: Session) -> dict:
    traveler_ids = [tt.traveler_id for tt in trip.trip_travelers]
    travelers = db.query(Traveler).filter(Traveler.id.in_(traveler_ids)).all() if traveler_ids else []
    return {
        "id": trip.id,
        "reference_code": trip.reference_code,
        "owner_user_id": trip.owner_user_id,
        "organization_id": trip.organization_id,
        "title": trip.title,
        "trip_mode": trip.trip_mode,
        "origin_city": trip.origin_city,
        "destination_city": trip.destination_city,
        "start_date": trip.start_date.isoformat(),
        "end_date": trip.end_date.isoformat(),
        "primary_timezone": trip.primary_timezone,
        "currency": trip.currency,
        "status": trip.status,
        "created_at": trip.created_at.isoformat(),
        "travelers": [
            {"id": t.id, "full_name": t.full_name, "email": t.email} for t in travelers
        ],
    }


@router.post("", status_code=201)
def create_trip_endpoint(
    payload: TripCreateRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    trip = create_trip(
        db,
        creator=user,
        title=payload.title,
        organization_id=payload.organization_id,
        trip_mode=payload.trip_mode,
        origin_city=payload.origin_city,
        destination_city=payload.destination_city,
        start_date=payload.start_date,
        end_date=payload.end_date,
        primary_timezone=payload.primary_timezone,
        currency=payload.currency,
        primary_traveler_name=payload.primary_traveler_name,
        ip_address=ip,
    )
    return {"trip": _serialize_trip(trip, db)}


@router.get("")
def list_trips_endpoint(
    organization_id: Optional[str] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trips = list_trips_for_user(db, user, organization_id=organization_id)
    return {"trips": [_serialize_trip(t, db) for t in trips]}


@router.get("/{trip_id}")
def get_trip_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    return {"trip": _serialize_trip(trip, db)}
