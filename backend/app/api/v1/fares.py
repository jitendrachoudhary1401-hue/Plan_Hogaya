from fastapi import APIRouter

from app.schemas import FareEstimateRequest
from app.services.fare_estimator import estimate_mumbai_fare, load_fare_rules

router = APIRouter(prefix="/fares", tags=["fares"])


@router.get("/rules")
def get_fare_rules():
    rules = load_fare_rules()
    return {
        "region": "Mumbai & Navi Mumbai (MMR)",
        "currency": "INR",
        "count": len(rules),
        "rules": rules,
    }


@router.post("/estimate")
def estimate_fare(payload: FareEstimateRequest):
    return estimate_mumbai_fare(
        mode=payload.mode,
        distance_km=payload.distance_km,
        origin_station=payload.origin_station,
        destination_station=payload.destination_station,
    )
