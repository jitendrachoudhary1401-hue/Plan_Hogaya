from typing import Optional
from fastapi import APIRouter, Depends, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.identity.models import Traveler, User
from app.modules.identity.service import get_current_user
from app.modules.recovery.models import Disruption
from app.modules.trips.demo_seed import seed_demo_connected_trip
from app.modules.trips.models import ItineraryItem, Trip
from app.modules.trips.schemas import (
    DemoTripSeedRequest,
    DependencyCreateRequest,
    ItineraryItemCreateRequest,
    ItineraryItemUpdateRequest,
    TripCreateRequest,
)
from app.modules.trips.service import (
    add_booking_dependency,
    add_itinerary_item,
    create_trip,
    delete_itinerary_item,
    get_trip_for_user,
    get_trip_graph,
    list_trip_revisions,
    list_trips_for_user,
    serialize_item,
    update_itinerary_item,
)

router = APIRouter(prefix="/trips", tags=["trips"])


def _serialize_trip(trip: Trip, db: Session) -> dict:
    traveler_ids = [tt.traveler_id for tt in trip.trip_travelers]
    travelers = db.query(Traveler).filter(Traveler.id.in_(traveler_ids)).all() if traveler_ids else []
    items_count = (
        db.query(func.count(ItineraryItem.id)).filter(ItineraryItem.trip_id == trip.id).scalar() or 0
    )
    open_disruptions = (
        db.query(func.count(Disruption.id))
        .filter(Disruption.trip_id == trip.id, Disruption.status != "resolved")
        .scalar()
        or 0
    )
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
        "current_revision_id": trip.current_revision_id,
        "items_count": items_count,
        "open_disruptions_count": open_disruptions,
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


@router.post("/demo/seed", status_code=201)
def seed_demo_trip_endpoint(
    payload: DemoTripSeedRequest = DemoTripSeedRequest(),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seeded = seed_demo_connected_trip(
        db,
        creator=user,
        organization_id=payload.organization_id,
        scenario=payload.scenario,
        with_disruption=payload.with_disruption,
    )
    trip = get_trip_for_user(db, seeded["trip_id"], user)
    return {
        "trip": _serialize_trip(trip, db),
        "disruption_id": seeded["disruption_id"],
        "provenance": "SANDBOX",
    }


@router.get("/{trip_id}")
def get_trip_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    return {"trip": _serialize_trip(trip, db)}


@router.post("/{trip_id}/items", status_code=201)
def create_itinerary_item_endpoint(
    trip_id: str,
    payload: ItineraryItemCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    item = add_itinerary_item(
        db,
        trip=trip,
        actor=user,
        item_type=payload.item_type,
        title=payload.title,
        sequence_order=payload.sequence_order,
        scheduled_start_utc=payload.scheduled_start_utc,
        scheduled_end_utc=payload.scheduled_end_utc,
        local_timezone=payload.local_timezone,
        location_name=payload.location_name,
        location_code=payload.location_code,
        data_provenance=payload.data_provenance,
        metadata=payload.metadata,
        connect_from_item_id=payload.connect_from_item_id,
        dependency_type=payload.dependency_type,
        required_buffer_minutes=payload.required_buffer_minutes,
        estimated_transit_minutes=payload.estimated_transit_minutes,
    )
    return {"item": serialize_item(item)}


@router.patch("/{trip_id}/items/{item_id}")
def update_itinerary_item_endpoint(
    trip_id: str,
    item_id: str,
    payload: ItineraryItemUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    item = update_itinerary_item(
        db,
        trip=trip,
        item_id=item_id,
        actor=user,
        updates=payload.model_dump(exclude_unset=True),
    )
    return {"item": serialize_item(item)}


@router.delete("/{trip_id}/items/{item_id}", status_code=204)
def delete_itinerary_item_endpoint(
    trip_id: str,
    item_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    delete_itinerary_item(db, trip=trip, item_id=item_id, actor=user)
    return None


@router.post("/{trip_id}/dependencies", status_code=201)
def create_dependency_endpoint(
    trip_id: str,
    payload: DependencyCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    edge = add_booking_dependency(
        db,
        trip=trip,
        actor=user,
        predecessor_item_id=payload.predecessor_item_id,
        successor_item_id=payload.successor_item_id,
        dependency_type=payload.dependency_type,
        required_buffer_minutes=payload.required_buffer_minutes,
        estimated_transit_minutes=payload.estimated_transit_minutes,
        notes=payload.notes,
    )
    return {"dependency": edge}


@router.get("/{trip_id}/graph")
def get_trip_graph_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    graph = get_trip_graph(db, trip)
    db.commit()
    return graph


@router.get("/{trip_id}/revisions")
def get_trip_revisions_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    return {"revisions": list_trip_revisions(db, trip)}
