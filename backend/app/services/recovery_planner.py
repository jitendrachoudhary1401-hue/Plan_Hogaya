from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from app.db.models import (
    AlternativeInventory,
    Booking,
    Dependency,
    Disruption,
    ImpactFinding,
    RecoveryOption,
    RecoveryOptionChange,
    Trip,
)


def _utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class ProviderAdapter(ABC):
    """Replaceable provider adapter interface (mock/fixture in MVP, GDS/NDC later)."""

    @abstractmethod
    def fetch_alternatives(
        self,
        db: Session,
        trip: Trip,
        disruption: Disruption,
        findings: List[ImpactFinding],
    ) -> List[AlternativeInventory]:
        raise NotImplementedError


class FixtureProviderAdapter(ProviderAdapter):
    """Curated demo & fixture catalog adapter."""

    def fetch_alternatives(
        self,
        db: Session,
        trip: Trip,
        disruption: Disruption,
        findings: List[ImpactFinding],
    ) -> List[AlternativeInventory]:
        items = (
            db.query(AlternativeInventory)
            .filter(
                (AlternativeInventory.trip_id == trip.id)
                | (
                    (AlternativeInventory.trip_id.is_(None))
                    & (AlternativeInventory.scenario_key == trip.demo_scenario_key)
                )
            )
            .all()
        )
        if items:
            return items
        # Fallback to generic reusable catalog entries
        return (
            db.query(AlternativeInventory)
            .filter(AlternativeInventory.trip_id.is_(None), AlternativeInventory.scenario_key == "generic")
            .all()
        )


def _normalize_weights(raw_weights: Optional[Dict[str, Any]]) -> Dict[str, float]:
    w = raw_weights or {}
    cost = float(w.get("cost", 35))
    arrival = float(w.get("arrival_time", 45))
    conn = float(w.get("minimal_connections", 60))
    comfort = float(w.get("comfort_parity", 50))
    total = cost + arrival + conn + comfort
    if total <= 0:
        return {"cost": 0.25, "time": 0.25, "itinerary_change": 0.25, "convenience": 0.25}
    return {
        "cost": round(cost / total, 4),
        "time": round(arrival / total, 4),
        "itinerary_change": round(conn / total, 4),
        "convenience": round(comfort / total, 4),
    }


def _score_candidate(
    extra_cost_minor: Optional[int],
    delay_minutes: int,
    changed_count: int,
    convenience: float,
    weights: Dict[str, float],
    currency: str,
) -> Tuple[float, Dict[str, Any]]:
    # Scale cost relative to 500,000 minor units (5000 INR or $5000)
    scale = 500_000.0 if currency == "INR" else 50_000.0
    cost_score = 0.5 if extra_cost_minor is None else max(0.0, min(1.0, 1.0 - (max(0, extra_cost_minor) / scale)))
    time_score = max(0.0, min(1.0, 1.0 - (max(0, delay_minutes) / 240.0)))
    change_score = max(0.0, min(1.0, 1.0 - (max(0, changed_count - 1) * 0.25)))
    conv_score = max(0.0, min(1.0, convenience))

    composite = (
        cost_score * weights["cost"]
        + time_score * weights["time"]
        + change_score * weights["itinerary_change"]
        + conv_score * weights["convenience"]
    )
    return round(composite * 100, 1), {
        "composite_score": round(composite * 100, 1),
        "cost": round(cost_score, 3),
        "time": round(time_score, 3),
        "itineraryChange": round(change_score, 3),
        "convenience": round(conv_score, 3),
        "weights": weights,
    }


def generate_recovery_options(
    db: Session,
    trip: Trip,
    disruption: Disruption,
    bookings: List[Booking],
    dependencies: List[Dependency],
    findings: List[ImpactFinding],
    weights_config: Optional[Dict[str, Any]] = None,
    max_extra_cost_minor: Optional[int] = None,
    avoid_cancellations: bool = False,
    sort_by: str = "recommended",
    adapter: Optional[ProviderAdapter] = None,
) -> Dict[str, Any]:
    """
    Generate deterministic, explainable recovery options from curated fixture inventory
    (or return structured constraint failure reasons when no feasible options exist).
    """
    provider = adapter or FixtureProviderAdapter()
    catalog = provider.fetch_alternatives(db, trip, disruption, findings)
    weights = _normalize_weights(weights_config)
    bookings_by_id = {b.id: b for b in bookings}

    # Mark previous proposed options for this disruption as stale
    db.query(RecoveryOption).filter(
        RecoveryOption.disruption_id == disruption.id,
        RecoveryOption.status == "proposed",
    ).update({"status": "stale"})

    disrupted_booking = bookings_by_id.get(disruption.booking_id) if disruption.booking_id else None
    downstream_ids = [
        f.booking_id
        for f in findings
        if f.impact_type in ("downstream", "at_risk", "unknown") and f.booking_id != disruption.booking_id
    ]
    downstream_bookings = [bookings_by_id[bid] for bid in downstream_ids if bid in bookings_by_id]

    candidate_bundles: List[Dict[str, Any]] = []
    rejected_reasons: List[str] = []

    # Bundle strategy 1: If curated scenario bundles exist in catalog metadata, assemble coherent multi-leg plans
    grouped_bundles: Dict[str, List[AlternativeInventory]] = {}
    ungrouped: List[AlternativeInventory] = []
    for item in catalog:
        b_key = (item.metadata_json or {}).get("bundle_key")
        if item.availability_status == "unavailable":
            rejected_reasons.append(f"Excluded '{item.title}': marked unavailable in catalog.")
            continue
        if b_key:
            grouped_bundles.setdefault(b_key, []).append(item)
        else:
            ungrouped.append(item)

    for b_key, items in sorted(grouped_bundles.items()):
        # Each bundle represents a coordinated recovery plan across affected downstream bookings
        sample_meta = items[0].metadata_json or {}
        plan_title = sample_meta.get("bundle_title", items[0].title)
        plan_summary = sample_meta.get("bundle_summary", f"Coordinated recovery plan ({b_key}).")
        delay_mins = int(sample_meta.get("estimated_delay_minutes", disruption.estimated_delay_minutes or 0))
        convenience = float(sample_meta.get("convenience_score", 0.8))
        policy_impact = sample_meta.get("policy_impact", "Demo policy estimate; verify terms with provider.")
        has_cancellation = any((it.metadata_json or {}).get("action") == "cancel" for it in items)

        if avoid_cancellations and has_cancellation:
            rejected_reasons.append(f"Excluded '{plan_title}': requires cancelling a downstream booking.")
            continue

        total_delta = 0
        total_refund = 0
        cost_known = True
        changes: List[Dict[str, Any]] = []
        assumptions: List[str] = [
            "Demo fixture estimate — does not reserve, ticket, cancel, or refund with providers.",
        ]
        needs_verification = False

        for it in items:
            meta = it.metadata_json or {}
            action = meta.get("action", "reschedule")
            target_kind = meta.get("target_kind", it.kind)
            target_booking = next(
                (b for b in downstream_bookings + ([disrupted_booking] if disrupted_booking else []) if b and b.kind == target_kind),
                None,
            )
            if it.availability_status in ("estimated", "unknown") or it.source_type == "demo":
                needs_verification = True

            delta = meta.get("cost_delta_minor")
            if delta is None:
                if it.price_minor is not None and target_booking and target_booking.estimated_price_minor is not None:
                    delta = it.price_minor - target_booking.estimated_price_minor
                elif it.price_minor is not None:
                    delta = it.price_minor
                else:
                    cost_known = False

            if delta is not None:
                total_delta += int(delta)
            refund_est = int(meta.get("refund_estimate_minor", 0) or 0)
            total_refund += refund_est

            if it.source_retrieved_at:
                assumptions.append(
                    f"{it.provider_name} ({it.source_type}): availability '{it.availability_status}' "
                    f"as of {it.source_retrieved_at.isoformat()}."
                )
            else:
                assumptions.append(f"{it.provider_name} ({it.source_type}): timestamp unknown; verify live terms.")

            if it.policy_summary:
                assumptions.append(it.policy_summary)

            changes.append(
                {
                    "action": action,
                    "original_booking_id": target_booking.id if target_booking else None,
                    "alternative_inventory_id": it.id,
                    "proposed_booking": {
                        "kind": it.kind,
                        "title": it.title,
                        "provider_name": it.provider_name,
                        "starts_at": it.starts_at.isoformat() if it.starts_at else None,
                        "ends_at": it.ends_at.isoformat() if it.ends_at else None,
                        "origin_code": it.origin_code,
                        "destination_code": it.destination_code,
                        "estimated_price_minor": it.price_minor,
                        "currency": it.currency or trip.currency,
                        "cancellation_policy": it.policy_summary,
                        "source_type": it.source_type,
                    },
                    "cost_delta_minor": delta,
                    "refund_estimate_minor": refund_est,
                    "currency": it.currency or trip.currency,
                    "reason": meta.get("change_reason") or it.policy_summary or f"Apply {it.title}",
                }
            )

        extra_cost = total_delta if cost_known else None
        if max_extra_cost_minor is not None and extra_cost is not None and extra_cost > max_extra_cost_minor:
            rejected_reasons.append(
                f"Excluded '{plan_title}': estimated extra cost {extra_cost} exceeds cap {max_extra_cost_minor}."
            )
            continue

        score_val, score_components = _score_candidate(
            extra_cost_minor=extra_cost,
            delay_minutes=delay_mins,
            changed_count=len(changes),
            convenience=convenience,
            weights=weights,
            currency=trip.currency,
        )
        candidate_bundles.append(
            {
                "title": plan_title,
                "summary": plan_summary,
                "estimated_extra_cost_minor": extra_cost,
                "currency": trip.currency,
                "estimated_delay_minutes": delay_mins,
                "convenience_score": convenience,
                "affected_booking_count": len(changes),
                "policy_impact": policy_impact,
                "score_components": score_components,
                "assumptions": list(dict.fromkeys(assumptions)),
                "needs_verification": needs_verification,
                "changes": changes,
                "_sort_score": score_val,
            }
        )

    # Fallback synthesis ONLY when no curated catalog exists for this trip/scenario
    if not catalog and not candidate_bundles and (disrupted_booking or downstream_bookings):
        delay_mins = disruption.estimated_delay_minutes or 60
        target_b = disrupted_booking or downstream_bookings[0]
        if target_b and target_b.starts_at and target_b.ends_at:
            # Option 1: Shift downstream bookings to preserve sequence
            shift_changes = []
            for db_item in downstream_bookings:
                if db_item.starts_at and db_item.ends_at:
                    new_start = _utc(db_item.starts_at) + timedelta(minutes=delay_mins)
                    new_end = _utc(db_item.ends_at) + timedelta(minutes=delay_mins)
                    shift_changes.append(
                        {
                            "action": "reschedule",
                            "original_booking_id": db_item.id,
                            "alternative_inventory_id": None,
                            "proposed_booking": {
                                "kind": db_item.kind,
                                "title": f"{db_item.title} (Rescheduled +{delay_mins}m)",
                                "provider_name": db_item.provider_name or "Manual / Pending Provider",
                                "starts_at": new_start.isoformat(),
                                "ends_at": new_end.isoformat(),
                                "currency": db_item.currency or trip.currency,
                                "source_type": "manual_proposal",
                            },
                            "cost_delta_minor": None,
                            "refund_estimate_minor": 0,
                            "currency": db_item.currency or trip.currency,
                            "reason": f"Shift start time by +{delay_mins} min to restore connection buffer.",
                        }
                    )
            if shift_changes:
                score_val, score_components = _score_candidate(
                    extra_cost_minor=None,
                    delay_minutes=delay_mins,
                    changed_count=len(shift_changes),
                    convenience=0.82,
                    weights=weights,
                    currency=trip.currency,
                )
                candidate_bundles.append(
                    {
                        "title": "Shift Downstream Schedule to Match Delay",
                        "summary": f"Adjust {len(shift_changes)} downstream booking(s) by +{delay_mins} min to restore buffers.",
                        "estimated_extra_cost_minor": None,
                        "currency": trip.currency,
                        "estimated_delay_minutes": delay_mins,
                        "convenience_score": 0.82,
                        "affected_booking_count": len(shift_changes),
                        "policy_impact": "Cost delta unknown — verify change fees directly with providers.",
                        "score_components": score_components,
                        "assumptions": [
                            "Manual itinerary proposal — live inventory and change fees unavailable.",
                            "Needs verification with each provider before confirming.",
                        ],
                        "needs_verification": True,
                        "changes": shift_changes,
                        "_sort_score": score_val,
                    }
                )

            if not avoid_cancellations and downstream_bookings:
                cancel_b = downstream_bookings[-1]
                score_val2, score_components2 = _score_candidate(
                    extra_cost_minor=0,
                    delay_minutes=delay_mins,
                    changed_count=1,
                    convenience=0.55,
                    weights=weights,
                    currency=trip.currency,
                )
                candidate_bundles.append(
                    {
                        "title": f"Cancel At-Risk Segment ({cancel_b.title})",
                        "summary": "Release the conflicted downstream booking to avoid a no-show penalty.",
                        "estimated_extra_cost_minor": 0,
                        "currency": trip.currency,
                        "estimated_delay_minutes": delay_mins,
                        "convenience_score": 0.55,
                        "affected_booking_count": 1,
                        "policy_impact": cancel_b.cancellation_policy or "Verify refund eligibility before cancelling.",
                        "score_components": score_components2,
                        "assumptions": [
                            "Estimated zero incremental spend; actual refund depends on provider fare rules.",
                        ],
                        "needs_verification": True,
                        "changes": [
                            {
                                "action": "cancel",
                                "original_booking_id": cancel_b.id,
                                "alternative_inventory_id": None,
                                "proposed_booking": {
                                    "kind": cancel_b.kind,
                                    "title": cancel_b.title,
                                    "status": "cancelled",
                                    "currency": cancel_b.currency or trip.currency,
                                },
                                "cost_delta_minor": 0,
                                "refund_estimate_minor": 0,
                                "currency": cancel_b.currency or trip.currency,
                                "reason": "Avoid no-show penalty on unreachable segment.",
                            }
                        ],
                        "_sort_score": score_val2,
                    }
                )

    if not candidate_bundles:
        return {
            "status": "no_feasible_options",
            "options": [],
            "rejected_reasons": rejected_reasons
            or ["No curated or feasible alternative inventory satisfies the selected constraints."],
            "data_status": "inventory_unavailable" if not catalog else "constraints_filtered_all",
        }

    if sort_by == "cost":
        candidate_bundles.sort(
            key=lambda x: (
                x["estimated_extra_cost_minor"] if x["estimated_extra_cost_minor"] is not None else 10**12,
                -x["_sort_score"],
            )
        )
    elif sort_by == "speed":
        candidate_bundles.sort(key=lambda x: (x["estimated_delay_minutes"], -x["_sort_score"]))
    elif sort_by == "least_change":
        candidate_bundles.sort(key=lambda x: (x["affected_booking_count"], -x["_sort_score"]))
    else:
        candidate_bundles.sort(key=lambda x: -x["_sort_score"])

    persisted_options: List[RecoveryOption] = []
    for idx, bundle in enumerate(candidate_bundles, start=1):
        opt = RecoveryOption(
            trip_id=trip.id,
            disruption_id=disruption.id,
            based_on_revision_id=trip.current_revision_id,
            rank=idx,
            title=bundle["title"],
            summary=bundle["summary"],
            estimated_extra_cost_minor=bundle["estimated_extra_cost_minor"],
            currency=bundle["currency"],
            estimated_delay_minutes=bundle["estimated_delay_minutes"],
            convenience_score=bundle["convenience_score"],
            affected_booking_count=bundle["affected_booking_count"],
            policy_impact=bundle["policy_impact"],
            score_components=bundle["score_components"],
            assumptions=bundle["assumptions"],
            needs_verification=bundle["needs_verification"],
            status="proposed",
        )
        db.add(opt)
        db.flush()

        for ch in bundle["changes"]:
            db.add(
                RecoveryOptionChange(
                    recovery_option_id=opt.id,
                    action=ch["action"],
                    original_booking_id=ch["original_booking_id"],
                    alternative_inventory_id=ch["alternative_inventory_id"],
                    proposed_booking=ch["proposed_booking"],
                    cost_delta_minor=ch["cost_delta_minor"],
                    refund_estimate_minor=ch["refund_estimate_minor"],
                    currency=ch["currency"],
                    reason=ch["reason"],
                )
            )
        persisted_options.append(opt)

    db.commit()
    for opt in persisted_options:
        db.refresh(opt)

    return {
        "status": "ok",
        "options": persisted_options,
        "rejected_reasons": rejected_reasons,
        "data_status": "demo_catalog" if catalog else "manual_synthesis",
    }
