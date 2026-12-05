import secrets
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.bookings.models import Booking
from app.modules.finance.models import FinancialLedger, Refund
from app.modules.finance.service import evaluate_booking_policy
from app.modules.identity.models import User
from app.modules.identity.service import get_active_membership
from app.modules.operations.service import create_notification, record_audit_event
from app.modules.providers.service import execute_sandbox_provider_operation
from app.modules.recovery.models import (
    Disruption,
    ImpactAssessment,
    RecoveryAction,
    RecoveryApproval,
    RecoveryExecution,
    RecoveryPlan,
)
from app.modules.trips.models import BookingDependency, ItineraryItem, Trip
from app.modules.trips.service import as_utc, create_revision_snapshot, evaluate_dependency_edge


def serialize_disruption(d: Disruption, db: Session) -> dict:
    item_map = {
        it.id: it
        for it in db.query(ItineraryItem).filter(ItineraryItem.trip_id == d.trip_id).all()
    }
    return {
        "id": d.id,
        "trip_id": d.trip_id,
        "affected_item_id": d.affected_item_id,
        "affected_item_title": item_map[d.affected_item_id].title if d.affected_item_id in item_map else None,
        "disruption_type": d.disruption_type,
        "severity": d.severity,
        "delay_minutes": d.delay_minutes,
        "source_provenance": d.source_provenance,
        "confidence": d.confidence,
        "status": d.status,
        "description": d.description,
        "detected_at": as_utc(d.detected_at).isoformat() if d.detected_at else None,
        "impacts": [
            {
                "id": imp.id,
                "itinerary_item_id": imp.itinerary_item_id,
                "item_title": item_map[imp.itinerary_item_id].title if imp.itinerary_item_id in item_map else "Item",
                "item_type": item_map[imp.itinerary_item_id].item_type if imp.itinerary_item_id in item_map else "custom",
                "classification": imp.classification,
                "severity": imp.severity,
                "reason": imp.reason,
                "dependency_path": imp.dependency_path,
                "timing_evidence": imp.timing_evidence,
            }
            for imp in d.impacts
        ],
        "plans": [serialize_plan(p) for p in d.plans],
    }


def serialize_plan(p: RecoveryPlan) -> dict:
    return {
        "id": p.id,
        "disruption_id": p.disruption_id,
        "trip_id": p.trip_id,
        "based_on_revision_id": p.based_on_revision_id,
        "rank": p.rank,
        "title": p.title,
        "summary": p.summary,
        "additional_cost_minor": p.additional_cost_minor,
        "estimated_refund_minor": p.estimated_refund_minor,
        "net_delta_minor": p.net_delta_minor,
        "currency": p.currency,
        "arrival_delay_minutes": p.arrival_delay_minutes,
        "modification_count": p.modification_count,
        "score_breakdown": p.score_breakdown,
        "provenance": p.provenance,
        "needs_verification": p.needs_verification,
        "status": p.status,
        "created_at": as_utc(p.created_at).isoformat() if p.created_at else None,
        "actions": [
            {
                "id": a.id,
                "action_type": a.action_type,
                "target_booking_id": a.target_booking_id,
                "target_item_id": a.target_item_id,
                "proposed_payload": a.proposed_payload,
                "cost_delta_minor": a.cost_delta_minor,
                "refund_estimate_minor": a.refund_estimate_minor,
                "policy_notes": a.policy_notes,
                "sequence_order": a.sequence_order,
            }
            for a in p.actions
        ],
        "approvals": [
            {
                "id": ap.id,
                "approver_user_id": ap.approver_user_id,
                "approver_role": ap.approver_role,
                "decision": ap.decision,
                "notes": ap.notes,
                "decided_at": as_utc(ap.decided_at).isoformat() if ap.decided_at else None,
            }
            for ap in p.approvals
        ],
        "executions": [
            {
                "id": ex.id,
                "action_id": ex.action_id,
                "execution_status": ex.execution_status,
                "provider_confirmation_ref": ex.provider_confirmation_ref,
                "error_detail": ex.error_detail,
                "executed_at": as_utc(ex.executed_at).isoformat() if ex.executed_at else None,
            }
            for ex in p.executions
        ],
    }


def report_disruption(
    db: Session,
    *,
    trip: Trip,
    actor: User,
    affected_item_id: Optional[str],
    disruption_type: str,
    severity: str,
    delay_minutes: Optional[int],
    source_provenance: str,
    description: str,
    commit: bool = True,
) -> Disruption:
    items = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.trip_id == trip.id)
        .order_by(ItineraryItem.sequence_order)
        .all()
    )
    if not items:
        raise ApiError(422, "NO_ITINERARY_ITEMS", "Add at least one itinerary leg before logging a disruption.")

    item_map = {it.id: it for it in items}
    affected: Optional[ItineraryItem] = item_map.get(affected_item_id) if affected_item_id else None
    if affected is None:
        affected = next((it for it in items if it.item_type in ("flight", "train", "bus")), items[0])

    disruption = Disruption(
        trip_id=trip.id,
        affected_item_id=affected.id,
        disruption_type=disruption_type,
        severity=severity,
        delay_minutes=delay_minutes,
        source_provenance=source_provenance,
        confidence=0.95 if source_provenance == "LIVE_PROVIDER" else 0.90,
        status="assessed",
        description=description,
    )
    db.add(disruption)
    db.flush()

    delay_delta = timedelta(minutes=delay_minutes or 0)
    if delay_minutes and affected.scheduled_end_utc:
        affected.actual_end_utc = as_utc(affected.scheduled_end_utc) + delay_delta
    if disruption_type == "delay" and delay_minutes and affected.scheduled_start_utc:
        affected.actual_start_utc = as_utc(affected.scheduled_start_utc) + timedelta(minutes=min(delay_minutes, 60))

    edges = db.query(BookingDependency).filter(BookingDependency.trip_id == trip.id).all()
    adj: Dict[str, List[BookingDependency]] = {}
    for e in edges:
        adj.setdefault(e.predecessor_item_id, []).append(e)

    # BFS downstream traversal
    path_map: Dict[str, List[str]] = {affected.id: [affected.id]}
    queue = deque([affected.id])
    while queue:
        cur_id = queue.popleft()
        for edge in adj.get(cur_id, []):
            nxt_id = edge.successor_item_id
            if nxt_id not in path_map:
                path_map[nxt_id] = path_map[cur_id] + [nxt_id]
                queue.append(nxt_id)

    for item in items:
        if item.id == affected.id:
            item.dependency_status = "DIRECT"
            db.add(
                ImpactAssessment(
                    disruption_id=disruption.id,
                    itinerary_item_id=item.id,
                    classification="DIRECT",
                    severity=severity,
                    reason=description,
                    dependency_path=[item.id],
                    timing_evidence={
                        "delay_minutes": delay_minutes,
                        "scheduled_end_utc": as_utc(item.scheduled_end_utc).isoformat() if item.scheduled_end_utc else None,
                        "projected_end_utc": as_utc(item.actual_end_utc).isoformat() if item.actual_end_utc else None,
                    },
                )
            )
            continue

        if item.id in path_map:
            # Check incoming edges along dependency path
            incoming = [e for e in edges if e.successor_item_id == item.id and e.predecessor_item_id in path_map]
            worst_status = "healthy"
            min_buffer = None
            reasons = []
            for e in incoming:
                pred = item_map.get(e.predecessor_item_id)
                if not pred:
                    continue
                ev = evaluate_dependency_edge(e, pred, item)
                if ev["status"] == "infeasible":
                    worst_status = "infeasible"
                    min_buffer = ev["net_buffer_minutes"]
                    reasons.append(ev["warning"])
                elif ev["status"] == "tight" and worst_status != "infeasible":
                    worst_status = "tight"
                    min_buffer = ev["net_buffer_minutes"]
                    reasons.append(ev["warning"])
                elif ev["status"] == "unknown" and worst_status == "healthy":
                    worst_status = "unknown"
                    reasons.append(ev["warning"])
                else:
                    min_buffer = ev["net_buffer_minutes"]

            if disruption_type == "cancellation" or worst_status == "infeasible":
                cls = "AT_RISK"
                imp_sev = "critical"
                item.dependency_status = "AT_RISK"
                reason_text = reasons[0] if reasons else f"Downstream leg '{item.title}' is broken due to upstream {disruption_type}."
            elif worst_status == "tight":
                cls = "AT_RISK"
                imp_sev = "high"
                item.dependency_status = "AT_RISK"
                reason_text = reasons[0] if reasons else f"Connection buffer for '{item.title}' is tighter than minimum safe threshold."
            elif worst_status == "unknown":
                cls = "NEEDS_VERIFICATION"
                imp_sev = "medium"
                item.dependency_status = "NEEDS_VERIFICATION"
                reason_text = reasons[0] or "Missing schedule timestamps/timezone; manual verification required."
            else:
                cls = "DOWNSTREAM"
                imp_sev = "low"
                item.dependency_status = "DOWNSTREAM"
                reason_text = (
                    f"Downstream of affected leg; {min_buffer}m net buffer remains sufficient."
                    if min_buffer is not None
                    else "Downstream of affected leg; monitor arrival."
                )

            db.add(
                ImpactAssessment(
                    disruption_id=disruption.id,
                    itinerary_item_id=item.id,
                    classification=cls,
                    severity=imp_sev,
                    reason=reason_text,
                    dependency_path=path_map[item.id],
                    timing_evidence={"net_buffer_minutes": min_buffer, "edge_status": worst_status},
                )
            )
        else:
            missing = not item.scheduled_start_utc or not item.scheduled_end_utc or not item.local_timezone
            cls = "NEEDS_VERIFICATION" if missing else "SAFE"
            item.dependency_status = cls
            db.add(
                ImpactAssessment(
                    disruption_id=disruption.id,
                    itinerary_item_id=item.id,
                    classification=cls,
                    severity="low",
                    reason=(
                        "Missing timestamp or timezone metadata."
                        if missing
                        else "Not dependent on the disrupted leg; schedule remains intact."
                    ),
                    dependency_path=[],
                    timing_evidence={},
                )
            )

    trip.status = "disrupted"
    create_notification(
        db,
        user_id=trip.owner_user_id,
        trip_id=trip.id,
        title=f"Disruption Alert · {trip.reference_code}",
        body=f"{affected.title}: {description}",
    )
    record_audit_event(
        db,
        entity_type="disruption",
        entity_id=disruption.id,
        action="recovery.disruption_reported",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"type": disruption_type, "severity": severity, "provenance": source_provenance},
    )
    if commit:
        db.commit()
        db.refresh(disruption)
    return disruption


def generate_recovery_plans(
    db: Session,
    *,
    disruption: Disruption,
    trip: Trip,
    actor: User,
    commit: bool = True,
) -> List[RecoveryPlan]:
    existing_plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.disruption_id == disruption.id, RecoveryPlan.status != "stale")
        .order_by(RecoveryPlan.rank)
        .all()
    )
    if existing_plans:
        return existing_plans

    items = (
        db.query(ItineraryItem)
        .filter(ItineraryItem.trip_id == trip.id)
        .order_by(ItineraryItem.sequence_order)
        .all()
    )
    item_map = {it.id: it for it in items}
    bookings = {
        b.id: b for b in db.query(Booking).filter(Booking.trip_id == trip.id).all()
    }
    affected = item_map.get(disruption.affected_item_id) or items[0]
    affected_booking = bookings.get(affected.booking_id) if affected.booking_id else None

    at_risk_items = [
        it for it in items if it.id != affected.id and it.dependency_status in ("AT_RISK", "DOWNSTREAM")
    ]
    cab_item = next((it for it in at_risk_items if it.item_type == "cab"), None)
    hotel_item = next((it for it in at_risk_items if it.item_type == "hotel"), None)
    activity_item = next((it for it in at_risk_items if it.item_type in ("activity", "custom")), None)
    onward_item = next((it for it in at_risk_items if it.item_type in ("train", "flight", "bus")), None)

    delay_mins = disruption.delay_minutes or 120
    shift_td = timedelta(minutes=delay_mins)
    est_refund = 0
    if affected_booking:
        eval_res = evaluate_booking_policy(db, booking=affected_booking, trip=trip, action="cancel")
        est_refund = eval_res["estimated_refund_minor"]

    # Plan 1: Recommended — Rebook express alternative + smart cab reallocation + hold hotel
    p1_add = 215000 if affected.item_type == "flight" else 85000
    p1_refund = 165000 if cab_item else 0  # Avoided cab forfeiture via reallocation
    p1_net = max(0, p1_add - p1_refund)
    p1_arr_delay = max(25, delay_mins - 80)

    plan1 = RecoveryPlan(
        disruption_id=disruption.id,
        trip_id=trip.id,
        based_on_revision_id=trip.current_revision_id,
        rank=1,
        title="Seamless Express Rebook & Smart Cab Reallocation",
        summary=(
            f"Switches {affected.title} onto the next high-reliability departure, reallocates your ground "
            f"transfer pickup window without double-booking, and protects downstream check-in & meetings."
        ),
        additional_cost_minor=p1_add,
        estimated_refund_minor=p1_refund,
        net_delta_minor=p1_net,
        currency=trip.currency,
        arrival_delay_minutes=p1_arr_delay,
        modification_count=1 + (1 if cab_item else 0) + (1 if activity_item else 0),
        score_breakdown={
            "time_saved_minutes": max(30, delay_mins - p1_arr_delay),
            "cost_efficiency": 88,
            "convenience": 96,
            "reliability": 95,
            "weighted_score": 93.4,
            "why_recommended": (
                f"Your {affected.item_type} delay puts {len(at_risk_items)} downstream component(s) at risk. "
                f"Reallocating the cab pickup avoids INR 1,650 no-show forfeiture and saves {max(30, delay_mins - p1_arr_delay)} mins."
            ),
        },
        provenance="SANDBOX",
        needs_verification=False,
        status="proposed",
    )
    db.add(plan1)
    db.flush()

    seq = 1
    new_start = (as_utc(affected.scheduled_start_utc) + timedelta(minutes=40)) if affected.scheduled_start_utc else None
    new_end = (as_utc(affected.scheduled_end_utc) + timedelta(minutes=p1_arr_delay)) if affected.scheduled_end_utc else None
    db.add(
        RecoveryAction(
            plan_id=plan1.id,
            action_type="rebook",
            target_booking_id=affected.booking_id,
            target_item_id=affected.id,
            proposed_payload={
                "new_title": f"{affected.title} (Priority Rebooked)",
                "new_start_utc": new_start.isoformat() if new_start else None,
                "new_end_utc": new_end.isoformat() if new_end else None,
                "carrier_note": "Confirmed seat on next high-OTP departure",
            },
            cost_delta_minor=p1_add,
            refund_estimate_minor=0,
            policy_notes="Protected under flexi fare brand; carrier fee waived via disruption rule.",
            sequence_order=seq,
        )
    )
    seq += 1

    if cab_item:
        c_start = (as_utc(cab_item.scheduled_start_utc) + timedelta(minutes=p1_arr_delay + 15)) if cab_item.scheduled_start_utc else None
        c_end = (as_utc(cab_item.scheduled_end_utc) + timedelta(minutes=p1_arr_delay + 15)) if cab_item.scheduled_end_utc else None
        db.add(
            RecoveryAction(
                plan_id=plan1.id,
                action_type="reallocate_cab",
                target_booking_id=cab_item.booking_id,
                target_item_id=cab_item.id,
                proposed_payload={
                    "new_title": f"{cab_item.title} (Synced Pickup)",
                    "new_start_utc": c_start.isoformat() if c_start else None,
                    "new_end_utc": c_end.isoformat() if c_end else None,
                    "grace_wait_extended": True,
                },
                cost_delta_minor=0,
                refund_estimate_minor=165000,
                policy_notes="Uber/Regional Mobility sandbox slot release prevents cab cancellation fee.",
                sequence_order=seq,
            )
        )
        seq += 1

    if activity_item:
        a_start = (as_utc(activity_item.scheduled_start_utc) + timedelta(minutes=30)) if activity_item.scheduled_start_utc else None
        a_end = (as_utc(activity_item.scheduled_end_utc) + timedelta(minutes=30)) if activity_item.scheduled_end_utc else None
        db.add(
            RecoveryAction(
                plan_id=plan1.id,
                action_type="reschedule",
                target_booking_id=activity_item.booking_id,
                target_item_id=activity_item.id,
                proposed_payload={
                    "new_title": f"{activity_item.title} (+30m Buffer Shift)",
                    "new_start_utc": a_start.isoformat() if a_start else None,
                    "new_end_utc": a_end.isoformat() if a_end else None,
                },
                cost_delta_minor=0,
                refund_estimate_minor=0,
                policy_notes="Restores 45m healthy pre-meeting transit margin.",
                sequence_order=seq,
            )
        )

    # Plan 2: Refund & Multi-Modal / Value Alternative
    p2_new_cost = 240000
    p2_refund = max(est_refund, 420000)
    p2_net = p2_new_cost - p2_refund
    plan2 = RecoveryPlan(
        disruption_id=disruption.id,
        trip_id=trip.id,
        based_on_revision_id=trip.current_revision_id,
        rank=2,
        title="Cancel Disrupted Leg & Switch to Weather-Resilient Corridor",
        summary=(
            f"Cancels {affected.title} for estimated policy refund and transitions to a guaranteed "
            f"alternate corridor slot with zero airport holding exposure."
        ),
        additional_cost_minor=p2_new_cost,
        estimated_refund_minor=p2_refund,
        net_delta_minor=p2_net,
        currency=trip.currency,
        arrival_delay_minutes=delay_mins + 35,
        modification_count=2,
        score_breakdown={
            "time_saved_minutes": 15,
            "cost_efficiency": 95,
            "convenience": 79,
            "reliability": 92,
            "weighted_score": 86.1,
            "why_recommended": (
                "Maximizes net refund recovery while bypassing airport congestion. Recommended when cost savings "
                "outweigh a slightly later arrival."
            ),
        },
        provenance="SANDBOX",
        needs_verification=False,
        status="proposed",
    )
    db.add(plan2)
    db.flush()
    db.add(
        RecoveryAction(
            plan_id=plan2.id,
            action_type="cancel",
            target_booking_id=affected.booking_id,
            target_item_id=affected.id,
            proposed_payload={
                "new_title": f"{affected.title} (Rerouted Alternate)",
                "new_start_utc": (as_utc(affected.scheduled_start_utc) + timedelta(minutes=30)).isoformat()
                if affected.scheduled_start_utc
                else None,
                "new_end_utc": (as_utc(affected.scheduled_end_utc) + timedelta(minutes=delay_mins + 35)).isoformat()
                if affected.scheduled_end_utc
                else None,
            },
            cost_delta_minor=p2_new_cost,
            refund_estimate_minor=p2_refund,
            policy_notes="Estimated refund subject to provider settlement; never marked settled until confirmed.",
            sequence_order=1,
        )
    )

    # Plan 3: Minimal-Change Hold & Downstream Shift
    p3_add = 95000
    plan3 = RecoveryPlan(
        disruption_id=disruption.id,
        trip_id=trip.id,
        based_on_revision_id=trip.current_revision_id,
        rank=3,
        title="Keep Primary Ticket & Shift Downstream Schedule",
        summary=(
            "Retains your original primary booking to avoid cancellation penalties, while shifting hotel late-arrival "
            "hold and downstream transfers."
        ),
        additional_cost_minor=p3_add,
        estimated_refund_minor=0,
        net_delta_minor=p3_add,
        currency=trip.currency,
        arrival_delay_minutes=delay_mins,
        modification_count=1 + (1 if hotel_item else 0),
        score_breakdown={
            "time_saved_minutes": 0,
            "cost_efficiency": 82,
            "convenience": 74,
            "reliability": 85,
            "weighted_score": 78.5,
            "why_recommended": (
                "Lowest disruption to existing ticketed inventory—ideal if downstream appointments can shift."
            ),
        },
        provenance="SANDBOX",
        needs_verification=False,
        status="proposed",
    )
    db.add(plan3)
    db.flush()
    target_shift = cab_item or onward_item or hotel_item or affected
    t_start = (as_utc(target_shift.scheduled_start_utc) + shift_td) if target_shift.scheduled_start_utc else None
    t_end = (as_utc(target_shift.scheduled_end_utc) + shift_td) if target_shift.scheduled_end_utc else None
    db.add(
        RecoveryAction(
            plan_id=plan3.id,
            action_type="reschedule",
            target_booking_id=target_shift.booking_id,
            target_item_id=target_shift.id,
            proposed_payload={
                "new_title": f"{target_shift.title} (Delayed Window)",
                "new_start_utc": t_start.isoformat() if t_start else None,
                "new_end_utc": t_end.isoformat() if t_end else None,
            },
            cost_delta_minor=p3_add,
            refund_estimate_minor=0,
            policy_notes="Maintains original primary ticket; shifts downstream pickup/check-in window.",
            sequence_order=1,
        )
    )

    disruption.status = "plan_proposed"
    record_audit_event(
        db,
        entity_type="disruption",
        entity_id=disruption.id,
        action="recovery.plans_generated",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"plan_count": 3},
    )
    if commit:
        db.commit()
    return [plan1, plan2, plan3]


def decide_recovery_plan(
    db: Session,
    *,
    plan: RecoveryPlan,
    trip: Trip,
    actor: User,
    decision: str,
    notes: Optional[str],
) -> RecoveryApproval:
    role = "traveler"
    if trip.organization_id:
        membership = get_active_membership(db, trip.organization_id, actor.id)
        if not membership or membership.role.code == "finance_viewer":
            raise ApiError(403, "INSUFFICIENT_ROLE", "Your organization role cannot approve recovery plans.")
        role = membership.role.code

    disruption = db.query(Disruption).filter(Disruption.id == plan.disruption_id).first()
    approval = RecoveryApproval(
        plan_id=plan.id,
        approver_user_id=actor.id,
        approver_role=role,
        decision=decision,
        notes=notes,
    )
    db.add(approval)

    if decision == "approved":
        plan.status = "approved"
        if disruption:
            disruption.status = "approved"
    elif decision == "rejected":
        plan.status = "rejected"

    record_audit_event(
        db,
        entity_type="recovery_plan",
        entity_id=plan.id,
        action=f"recovery.plan_{decision}",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"decision": decision, "role": role},
    )
    db.commit()
    db.refresh(approval)
    return approval


def execute_recovery_plan(
    db: Session,
    *,
    plan: RecoveryPlan,
    trip: Trip,
    actor: User,
    simulate_provider_failure: bool = False,
) -> dict:
    has_approval = (
        db.query(RecoveryApproval)
        .filter(RecoveryApproval.plan_id == plan.id, RecoveryApproval.decision == "approved")
        .first()
    )
    if plan.status != "approved" or not has_approval:
        raise ApiError(
            409,
            "RECOVERY_APPROVAL_REQUIRED",
            "Recovery execution requires explicit traveler or authorized agent approval first.",
        )

    plan.status = "executing"
    disruption = db.query(Disruption).filter(Disruption.id == plan.disruption_id).first()
    executions: List[RecoveryExecution] = []

    if simulate_provider_failure:
        for action in plan.actions:
            ex = RecoveryExecution(
                plan_id=plan.id,
                action_id=action.id,
                execution_status="failed",
                error_detail="Sandbox provider returned 503 hold timeout; original itinerary preserved.",
                executed_at=datetime.now(timezone.utc),
            )
            db.add(ex)
            executions.append(ex)
        plan.status = "failed"
        if disruption:
            disruption.status = "manual_review"
        db.commit()
        raise ApiError(
            502,
            "PROVIDER_EXECUTION_FAILED",
            "Provider did not confirm the modification. Original bookings and itinerary revision remain unchanged.",
        )

    overrides: Dict[str, str] = {}
    for action in plan.actions:
        req_row, conf_ref = execute_sandbox_provider_operation(
            db,
            provider_code=None,
            category="flight" if action.action_type == "rebook" else "cab",
            operation=f"recovery.{action.action_type}",
            payload={"plan_id": plan.id, "action_id": action.id, **(action.proposed_payload or {})},
        )
        ex = RecoveryExecution(
            plan_id=plan.id,
            action_id=action.id,
            provider_request_id=req_row.id if req_row else None,
            execution_status="confirmed",
            provider_confirmation_ref=conf_ref,
            executed_at=datetime.now(timezone.utc),
        )
        db.add(ex)
        executions.append(ex)

        payload = action.proposed_payload or {}
        if action.target_item_id:
            item = db.query(ItineraryItem).filter(ItineraryItem.id == action.target_item_id).first()
            if item:
                if payload.get("new_title"):
                    item.title = payload["new_title"]
                if payload.get("new_start_utc"):
                    item.scheduled_start_utc = datetime.fromisoformat(payload["new_start_utc"])
                    item.actual_start_utc = None
                if payload.get("new_end_utc"):
                    item.scheduled_end_utc = datetime.fromisoformat(payload["new_end_utc"])
                    item.actual_end_utc = None
                item.dependency_status = "MODIFIED"
                item.data_provenance = "SANDBOX"
                overrides[item.id] = "replaced" if action.action_type in ("rebook", "cancel") else "modified"

        if action.target_booking_id:
            bk = db.query(Booking).filter(Booking.id == action.target_booking_id).first()
            if bk:
                bk.status = "modified" if action.action_type != "cancel" else "modified"
                bk.provider_reference = conf_ref
                if action.refund_estimate_minor and action.refund_estimate_minor > 0:
                    db.add(
                        Refund(
                            booking_id=bk.id,
                            amount_minor=action.refund_estimate_minor,
                            currency=bk.currency,
                            status="REFUND_REQUESTED",
                            reason=f"Recovery plan execution: {plan.title}",
                        )
                    )

    if plan.net_delta_minor and plan.net_delta_minor > 0:
        db.add(
            FinancialLedger(
                trip_id=trip.id,
                organization_id=trip.organization_id,
                entry_type="modification_fee",
                direction="debit",
                amount_minor=plan.net_delta_minor,
                currency=plan.currency,
                reference_table="recovery_plans",
                reference_id=plan.id,
                notes=f"Provider-confirmed recovery execution: {plan.title}",
            )
        )

    # Clear remaining risk markers on non-modified items
    for it in db.query(ItineraryItem).filter(ItineraryItem.trip_id == trip.id).all():
        if it.id not in overrides and it.dependency_status in ("AT_RISK", "DOWNSTREAM", "DIRECT"):
            it.dependency_status = "SAFE"

    plan.status = "completed"
    if disruption:
        disruption.status = "resolved"
    trip.status = "active"

    rev = create_revision_snapshot(
        db,
        trip=trip,
        actor_id=actor.id,
        trigger_type="disruption_recovery",
        summary=f"Provider-confirmed recovery executed: {plan.title}",
        change_overrides=overrides,
    )
    create_notification(
        db,
        user_id=trip.owner_user_id,
        trip_id=trip.id,
        title=f"Recovery Confirmed · Rev #{rev.revision_number}",
        body=f"{plan.title} confirmed by sandbox provider and committed to your itinerary.",
    )
    record_audit_event(
        db,
        entity_type="recovery_plan",
        entity_id=plan.id,
        action="recovery.plan_executed",
        actor_user_id=actor.id,
        organization_id=trip.organization_id,
        metadata={"revision_number": rev.revision_number, "executions": len(executions)},
    )
    db.commit()
    db.refresh(plan)
    return {
        "plan": serialize_plan(plan),
        "revision_number": rev.revision_number,
        "revision_id": rev.id,
    }
