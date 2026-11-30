from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.errors import ApiError
from app.db.base import get_db
from app.db.models import AuditLog, Trip, User
from app.services.seed import create_scenario_trip

router = APIRouter(prefix="/demo-scenarios", tags=["demo-scenarios"])

SCENARIOS = [
    {
        "key": "mumbai_arrival",
        "title": "Mumbai Arrival Cascading Delay (AI-310 +135m)",
        "traveler": "Priya Sharma",
        "route": "DEL -> BOM",
        "summary": "5 connected bookings (Flight, Chauffeur, Hotel, Welcome Dinner, Next-Day Rail). Demonstrates missed transfer & dinner conflict with 3 ranked demo recovery options.",
    },
    {
        "key": "london_fog",
        "title": "Heathrow Fog Ground Hold (BA-142 +45m)",
        "traveler": "David Chen",
        "route": "LHR -> JFK",
        "summary": "Weather slot delay threatening tight JFK ground transfer buffer.",
    },
    {
        "key": "singapore_resolved",
        "title": "Frankfurt Gate Change (LH-400 Resolved)",
        "traveler": "Helena Vance",
        "route": "FRA -> SIN",
        "summary": "Pre-resolved scenario showing preserved original plan and audit decision history.",
    },
]


@router.get("")
def list_demo_scenarios():
    return {"scenarios": SCENARIOS, "provenance": "All scenarios contain synthetic demo data."}


@router.post("/{scenario_key}/load")
def load_demo_scenario(
    scenario_key: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if scenario_key not in {s["key"] for s in SCENARIOS}:
        raise ApiError(404, "SCENARIO_NOT_FOUND", f"Unknown demo scenario '{scenario_key}'.")

    trip = create_scenario_trip(db, user.tenant_id, user.id, scenario_key)
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Loaded demo scenario '{scenario_key}' as {trip.case_code}",
            status="Success",
        )
    )
    db.commit()
    return {"trip_id": trip.id, "case_code": trip.case_code, "scenario_key": scenario_key}


@router.post("/reset")
def reset_demo_workspace(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Restore baseline seeded demo scenarios for the current tenant."""
    db.query(Trip).filter(Trip.tenant_id == user.tenant_id).delete()
    db.commit()

    t1 = create_scenario_trip(db, user.tenant_id, user.id, "mumbai_arrival")
    t2 = create_scenario_trip(db, user.tenant_id, user.id, "london_fog")
    t3 = create_scenario_trip(db, user.tenant_id, user.id, "singapore_resolved")
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event="Reset tenant workspace to baseline demo scenarios",
            status="Success",
        )
    )
    db.commit()
    return {
        "reset": True,
        "trip_ids": [t1.id, t2.id, t3.id],
        "primary_trip_id": t1.id,
    }
