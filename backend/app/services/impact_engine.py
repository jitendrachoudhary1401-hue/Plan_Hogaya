from __future__ import annotations

from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from app.db.models import Booking, Dependency, Disruption, ImpactFinding


MAX_TRAVERSAL_DEPTH = 25


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def would_create_cycle(
    dependencies: List[Dependency],
    predecessor_id: str,
    successor_id: str,
) -> bool:
    """Return True if adding predecessor_id -> successor_id creates a self-link or cycle."""
    if predecessor_id == successor_id:
        return True

    adj: Dict[str, List[str]] = {}
    for dep in dependencies:
        adj.setdefault(dep.predecessor_booking_id, []).append(dep.successor_booking_id)

    # Check if predecessor_id is reachable from successor_id
    visited: Set[str] = set()
    queue: deque[str] = deque([successor_id])
    while queue:
        current = queue.popleft()
        if current == predecessor_id:
            return True
        if current in visited:
            continue
        visited.add(current)
        for nxt in adj.get(current, []):
            if nxt not in visited:
                queue.append(nxt)
    return False


def analyze_disruption_impacts(
    disruption: Disruption,
    bookings: List[Booking],
    dependencies: List[Dependency],
    analysis_revision: int = 1,
) -> List[ImpactFinding]:
    """
    Traverse outgoing dependency edges from the disrupted booking(s), evaluate
    timing/buffer arithmetic, and preserve uncertainty when fields are missing.
    """
    bookings_by_id: Dict[str, Booking] = {b.id: b for b in bookings}
    outgoing: Dict[str, List[Dependency]] = {}
    for dep in dependencies:
        outgoing.setdefault(dep.predecessor_booking_id, []).append(dep)

    findings: List[ImpactFinding] = []
    # Track projected effective end time for each visited booking
    projected_ends: Dict[str, Optional[datetime]] = {}
    projected_delays: Dict[str, int] = {}

    if disruption.booking_id and disruption.booking_id in bookings_by_id:
        roots = [bookings_by_id[disruption.booking_id]]
    else:
        # Trip-wide disruption (e.g. weather): evaluate all bookings
        roots = sorted(
            bookings,
            key=lambda b: (_ensure_utc(b.starts_at) or datetime.max.replace(tzinfo=timezone.utc)),
        )

    queue: deque[Tuple[str, int, List[Dict[str, Any]]]] = deque()
    visited: Set[str] = set()

    for root in roots:
        orig_end = _ensure_utc(root.ends_at)
        orig_start = _ensure_utc(root.starts_at)
        delay_mins = disruption.estimated_delay_minutes or 0
        is_cancelled = disruption.type in (
            "cancellation",
            "hotel_cancelled",
            "activity_cancelled",
            "transfer_failure",
        )

        if is_cancelled:
            severity = "critical" if disruption.severity == "unknown" else disruption.severity
            reason = f"Directly affected by {disruption.type.replace('_', ' ')}: {disruption.description}"
            projected_ends[root.id] = None
            projected_delays[root.id] = delay_mins
        elif orig_end is None or orig_start is None or not root.timezone:
            severity = "unknown"
            reason = (
                f"Directly affected ({disruption.description}), but start/end time or timezone is missing; "
                "requires agent verification."
            )
            projected_ends[root.id] = None
            projected_delays[root.id] = delay_mins
        else:
            severity = disruption.severity if disruption.severity != "unknown" else (
                "critical" if delay_mins >= 90 else ("high" if delay_mins >= 30 else "medium")
            )
            eff_end = orig_end + timedelta(minutes=delay_mins)
            projected_ends[root.id] = eff_end
            projected_delays[root.id] = delay_mins
            reason = (
                f"Direct disruption ({disruption.type}): {root.title} delayed by +{delay_mins} min "
                f"(revised end {eff_end.isoformat()})."
            )

        path_node = {"booking_id": root.id, "title": root.title, "edge_label": "Direct trigger"}
        findings.append(
            ImpactFinding(
                disruption_id=disruption.id,
                booking_id=root.id,
                impact_type="direct",
                severity=severity,
                reason=reason,
                dependency_path=[path_node],
                evidence={
                    "disruption_type": disruption.type,
                    "estimated_delay_minutes": delay_mins,
                    "original_end": orig_end.isoformat() if orig_end else None,
                    "projected_end": projected_ends[root.id].isoformat() if projected_ends[root.id] else None,
                    "timezone": root.timezone,
                },
                analysis_revision=analysis_revision,
            )
        )
        visited.add(root.id)
        queue.append((root.id, 0, [path_node]))

    while queue:
        curr_id, depth, path = queue.popleft()
        if depth >= MAX_TRAVERSAL_DEPTH:
            continue
        for dep in outgoing.get(curr_id, []):
            succ = bookings_by_id.get(dep.successor_booking_id)
            if not succ or succ.id in visited:
                continue
            visited.add(succ.id)

            pred = bookings_by_id[curr_id]
            pred_eff_end = projected_ends.get(curr_id)
            succ_start = _ensure_utc(succ.starts_at)
            succ_end = _ensure_utc(succ.ends_at)
            next_path = path + [
                {
                    "booking_id": succ.id,
                    "title": succ.title,
                    "edge_label": dep.label,
                    "relationship_type": dep.relationship_type,
                }
            ]

            transfer_mins = dep.transfer_duration_minutes or 0
            buffer_mins = dep.minimum_buffer_minutes or 0
            required_slack = transfer_mins + buffer_mins

            # Special handling for hotel late-hold guarantee windows
            hold_until_iso = (succ.metadata_json or {}).get("hold_until_utc")
            hold_until_dt = None
            if hold_until_iso:
                try:
                    hold_until_dt = _ensure_utc(datetime.fromisoformat(hold_until_iso))
                except ValueError:
                    hold_until_dt = None

            if disruption.type in ("cancellation", "hotel_cancelled", "transfer_failure") and pred.id == disruption.booking_id:
                impact_type = "downstream"
                severity = "critical"
                reason = (
                    f"Predecessor '{pred.title}' was cancelled/failed ({dep.label}), leaving "
                    f"'{succ.title}' without required upstream connection."
                )
                projected_ends[succ.id] = succ_end
                evidence = {
                    "predecessor_cancelled": True,
                    "required_buffer_minutes": buffer_mins,
                    "transfer_duration_minutes": transfer_mins,
                }
            elif pred_eff_end is None or succ_start is None or not succ.timezone:
                impact_type = "unknown"
                severity = "unknown"
                reason = (
                    f"Cannot verify connection to '{succ.title}' via '{dep.label}' because timing or timezone "
                    "data is incomplete. Needs agent verification."
                )
                projected_ends[succ.id] = succ_end
                evidence = {
                    "missing_timing_or_timezone": True,
                    "pred_effective_end": pred_eff_end.isoformat() if pred_eff_end else None,
                    "succ_start": succ_start.isoformat() if succ_start else None,
                    "succ_timezone": succ.timezone,
                }
            else:
                earliest_ready = pred_eff_end + timedelta(minutes=required_slack)
                grace_minutes = int((succ.metadata_json or {}).get("grace_minutes", 0) or 0)
                effective_deadline = hold_until_dt if hold_until_dt else (succ_start + timedelta(minutes=grace_minutes))
                margin_minutes = int((effective_deadline - earliest_ready).total_seconds() // 60)

                if hold_until_dt and earliest_ready <= hold_until_dt:
                    impact_type = "safe"
                    severity = "low"
                    reason = (
                        f"'{succ.title}' remains protected under late-arrival hold until "
                        f"{hold_until_dt.isoformat()} (projected ready {earliest_ready.isoformat()}, "
                        f"+{margin_minutes} min margin)."
                    )
                    projected_ends[succ.id] = succ_end
                elif margin_minutes < 0:
                    impact_type = "downstream"
                    severity = "critical"
                    shortfall = abs(margin_minutes)
                    reason = (
                        f"Missed window for '{succ.title}' ({dep.label}): projected ready at "
                        f"{earliest_ready.isoformat()} exceeds deadline {effective_deadline.isoformat()} "
                        f"by {shortfall} min."
                    )
                    projected_ends[succ.id] = (
                        succ_end + timedelta(minutes=shortfall) if succ_end else None
                    )
                elif margin_minutes < 20:
                    impact_type = "at_risk"
                    severity = "high"
                    reason = (
                        f"Tight buffer for '{succ.title}' ({dep.label}): only {margin_minutes} min slack "
                        f"remaining after {required_slack} min transfer + buffer."
                    )
                    projected_ends[succ.id] = succ_end
                else:
                    impact_type = "safe"
                    severity = "low"
                    reason = (
                        f"'{succ.title}' retains {margin_minutes} min buffer after '{pred.title}'."
                    )
                    projected_ends[succ.id] = succ_end

                evidence = {
                    "pred_effective_end": pred_eff_end.isoformat(),
                    "transfer_duration_minutes": transfer_mins,
                    "minimum_buffer_minutes": buffer_mins,
                    "earliest_ready": earliest_ready.isoformat(),
                    "effective_deadline": effective_deadline.isoformat(),
                    "margin_minutes": margin_minutes,
                }

            findings.append(
                ImpactFinding(
                    disruption_id=disruption.id,
                    booking_id=succ.id,
                    impact_type=impact_type,
                    severity=severity,
                    reason=reason,
                    dependency_path=next_path,
                    evidence=evidence,
                    analysis_revision=analysis_revision,
                )
            )
            queue.append((succ.id, depth + 1, next_path))

    return findings


def compute_schedule_warnings(
    bookings: List[Booking],
    dependencies: List[Dependency],
) -> List[Dict[str, Any]]:
    """Evaluate baseline schedule risks for a trip prior to or independent of a disruption."""
    by_id = {b.id: b for b in bookings}
    warnings: List[Dict[str, Any]] = []

    for dep in dependencies:
        pred = by_id.get(dep.predecessor_booking_id)
        succ = by_id.get(dep.successor_booking_id)
        if not pred or not succ:
            continue
        p_end = _ensure_utc(pred.ends_at)
        s_start = _ensure_utc(succ.starts_at)
        if not p_end or not s_start or not pred.timezone or not succ.timezone:
            warnings.append(
                {
                    "dependency_id": dep.id,
                    "severity": "unknown",
                    "title": f"Unverified link: {pred.title} -> {succ.title}",
                    "reason": "Missing start/end timestamps or timezone; buffer cannot be verified.",
                }
            )
            continue

        required = (dep.transfer_duration_minutes or 0) + (dep.minimum_buffer_minutes or 0)
        actual_gap = int((s_start - p_end).total_seconds() // 60)
        if actual_gap < required:
            warnings.append(
                {
                    "dependency_id": dep.id,
                    "severity": "high" if actual_gap < 0 else "medium",
                    "title": f"Tight buffer ({actual_gap}m vs {required}m required)",
                    "reason": (
                        f"{dep.label}: '{pred.title}' ends {p_end.isoformat()} and '{succ.title}' "
                        f"starts {s_start.isoformat()} ({actual_gap} min gap; {required} min recommended)."
                    ),
                }
            )
    return warnings
