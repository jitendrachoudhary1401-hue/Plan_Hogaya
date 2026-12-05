from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.modules.identity.models import User
from app.modules.identity.service import get_current_user
from app.modules.recovery.models import Disruption, RecoveryPlan
from app.modules.recovery.schemas import (
    DisruptionCreateRequest,
    RecoveryApprovalRequest,
    RecoveryExecuteRequest,
)
from app.modules.recovery.service import (
    decide_recovery_plan,
    execute_recovery_plan,
    generate_recovery_plans,
    report_disruption,
    serialize_disruption,
    serialize_plan,
)
from app.modules.trips.service import get_trip_for_user

router = APIRouter(tags=["recovery"])


@router.post("/trips/{trip_id}/disruptions", status_code=201)
def create_disruption_endpoint(
    trip_id: str,
    payload: DisruptionCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    disruption = report_disruption(
        db,
        trip=trip,
        actor=user,
        affected_item_id=payload.affected_item_id,
        disruption_type=payload.disruption_type,
        severity=payload.severity,
        delay_minutes=payload.delay_minutes,
        source_provenance=payload.source_provenance,
        description=payload.description,
    )
    return {"disruption": serialize_disruption(disruption, db)}


@router.get("/trips/{trip_id}/disruptions")
def list_trip_disruptions_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    disruptions = (
        db.query(Disruption)
        .filter(Disruption.trip_id == trip.id)
        .order_by(Disruption.detected_at.desc())
        .all()
    )
    return {"disruptions": [serialize_disruption(d, db) for d in disruptions]}


@router.post("/disruptions/{disruption_id}/plans", status_code=201)
def generate_plans_endpoint(
    disruption_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    disruption = db.query(Disruption).filter(Disruption.id == disruption_id).first()
    if not disruption:
        raise ApiError(404, "DISRUPTION_NOT_FOUND", "Disruption not found.")
    trip = get_trip_for_user(db, disruption.trip_id, user)
    plans = generate_recovery_plans(db, disruption=disruption, trip=trip, actor=user)
    return {"plans": [serialize_plan(p) for p in plans]}


@router.post("/recovery-plans/{plan_id}/approve")
def approve_recovery_plan_endpoint(
    plan_id: str,
    payload: RecoveryApprovalRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(RecoveryPlan).filter(RecoveryPlan.id == plan_id).first()
    if not plan:
        raise ApiError(404, "RECOVERY_PLAN_NOT_FOUND", "Recovery plan not found.")
    trip = get_trip_for_user(db, plan.trip_id, user)
    approval = decide_recovery_plan(
        db,
        plan=plan,
        trip=trip,
        actor=user,
        decision=payload.decision,
        notes=payload.notes,
    )
    return {
        "approval": {
            "id": approval.id,
            "decision": approval.decision,
            "approver_role": approval.approver_role,
            "decided_at": approval.decided_at.isoformat(),
        },
        "plan": serialize_plan(plan),
    }


@router.post("/recovery-plans/{plan_id}/execute")
def execute_recovery_plan_endpoint(
    plan_id: str,
    payload: RecoveryExecuteRequest = RecoveryExecuteRequest(),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(RecoveryPlan).filter(RecoveryPlan.id == plan_id).first()
    if not plan:
        raise ApiError(404, "RECOVERY_PLAN_NOT_FOUND", "Recovery plan not found.")
    trip = get_trip_for_user(db, plan.trip_id, user)
    return execute_recovery_plan(
        db,
        plan=plan,
        trip=trip,
        actor=user,
        simulate_provider_failure=payload.simulate_provider_failure,
    )
