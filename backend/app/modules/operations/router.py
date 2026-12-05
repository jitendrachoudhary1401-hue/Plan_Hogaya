from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.modules.bookings.models import Booking
from app.modules.finance.models import FinancialLedger, PolicyRule, PolicyVersion, Refund
from app.modules.finance.schemas import CorporatePolicyCreateRequest
from app.modules.identity.models import Organization, OrganizationMember, Traveler, User
from app.modules.identity.service import get_active_membership, get_current_user, get_organization_for_member
from app.modules.operations.models import AuditLog, Notification, SupportTicket
from app.modules.operations.service import create_support_ticket, list_user_notifications, record_audit_event
from app.modules.providers.models import Provider, ProviderRequest
from app.modules.providers.service import ensure_standard_providers
from app.modules.recovery.models import Disruption, RecoveryPlan
from app.modules.trips.models import Trip
from app.modules.trips.service import get_trip_for_user

router = APIRouter(tags=["operations"])


class SupportTicketCreateRequest(BaseModel):
    trip_id: str
    disruption_id: Optional[str] = None
    priority: str = Field(default="medium")
    summary: str = Field(min_length=4, max_length=400)


@router.get("/notifications")
def get_notifications_endpoint(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notes = list_user_notifications(db, user.id)
    return {
        "notifications": [
            {
                "id": n.id,
                "trip_id": n.trip_id,
                "channel": n.channel,
                "title": n.title,
                "body": n.body,
                "read_at": n.read_at.isoformat() if n.read_at else None,
                "created_at": n.created_at.isoformat(),
            }
            for n in notes
        ]
    }


@router.post("/notifications/{notification_id}/read")
def mark_notification_read_endpoint(
    notification_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if not note:
        raise ApiError(404, "NOTIFICATION_NOT_FOUND", "Notification not found.")
    note.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "read"}


@router.post("/support-tickets", status_code=201)
def create_support_ticket_endpoint(
    payload: SupportTicketCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, payload.trip_id, user)
    ticket = create_support_ticket(
        db,
        trip_id=trip.id,
        disruption_id=payload.disruption_id,
        created_by_user_id=user.id,
        priority=payload.priority,
        summary=payload.summary,
    )
    db.commit()
    return {
        "ticket": {
            "id": ticket.id,
            "trip_id": ticket.trip_id,
            "priority": ticket.priority,
            "status": ticket.status,
            "summary": ticket.summary,
            "created_at": ticket.created_at.isoformat(),
        }
    }


@router.get("/agency/overview")
def agency_overview_endpoint(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    memberships = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.user_id == user.id, OrganizationMember.status == "active")
        .all()
    )
    agency_orgs = [m.organization for m in memberships if m.organization.org_type == "agency"]
    org_ids = [o.id for o in agency_orgs]

    trips = (
        db.query(Trip).filter(Trip.organization_id.in_(org_ids)).order_by(Trip.created_at.desc()).all()
        if org_ids
        else []
    )
    trip_ids = [t.id for t in trips]
    bookings = db.query(Booking).filter(Booking.trip_id.in_(trip_ids)).all() if trip_ids else []
    disruptions = (
        db.query(Disruption).filter(Disruption.trip_id.in_(trip_ids)).order_by(Disruption.detected_at.desc()).all()
        if trip_ids
        else []
    )
    pending_plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.trip_id.in_(trip_ids), RecoveryPlan.status.in_(["proposed", "approved"]))
        .all()
        if trip_ids
        else []
    )
    team_members = (
        db.query(OrganizationMember).filter(OrganizationMember.organization_id.in_(org_ids)).all()
        if org_ids
        else []
    )
    clients = (
        db.query(Traveler).filter(Traveler.organization_id.in_(org_ids)).all() if org_ids else []
    )
    recent_audit = (
        db.query(AuditLog)
        .filter(AuditLog.organization_id.in_(org_ids))
        .order_by(AuditLog.created_at.desc())
        .limit(15)
        .all()
        if org_ids
        else []
    )

    gross_volume_minor = sum(b.total_amount_minor for b in bookings if b.status != "cancelled")
    return {
        "organizations": [
            {"id": o.id, "name": o.name, "slug": o.slug, "currency": o.default_currency}
            for o in agency_orgs
        ],
        "metrics": {
            "total_clients": len(clients),
            "active_trips": len([t for t in trips if t.status in ("active", "disrupted")]),
            "total_trips": len(trips),
            "total_bookings": len(bookings),
            "open_disruptions": len([d for d in disruptions if d.status != "resolved"]),
            "pending_recovery_approvals": len(pending_plans),
            "gross_booking_volume_minor": gross_volume_minor,
            "estimated_commission_minor": int(round(gross_volume_minor * 0.065)),
        },
        "trips": [
            {
                "id": t.id,
                "reference_code": t.reference_code,
                "title": t.title,
                "origin_city": t.origin_city,
                "destination_city": t.destination_city,
                "start_date": t.start_date.isoformat(),
                "end_date": t.end_date.isoformat(),
                "status": t.status,
            }
            for t in trips
        ],
        "disruption_queue": [
            {
                "id": d.id,
                "trip_id": d.trip_id,
                "disruption_type": d.disruption_type,
                "severity": d.severity,
                "status": d.status,
                "description": d.description,
                "source_provenance": d.source_provenance,
                "detected_at": d.detected_at.isoformat(),
            }
            for d in disruptions
        ],
        "team_activity": [
            {
                "member_name": m.user.full_name,
                "email": m.user.email,
                "role_code": m.role.code,
                "status": m.status,
            }
            for m in team_members
        ],
        "recent_audit": [
            {
                "id": a.id,
                "action": a.action,
                "entity_type": a.entity_type,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_audit
        ],
    }


@router.get("/corporate/overview")
def corporate_overview_endpoint(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    memberships = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.user_id == user.id, OrganizationMember.status == "active")
        .all()
    )
    corp_orgs = [m.organization for m in memberships if m.organization.org_type == "corporate"]
    org_ids = [o.id for o in corp_orgs]

    trips = (
        db.query(Trip).filter(Trip.organization_id.in_(org_ids)).order_by(Trip.created_at.desc()).all()
        if org_ids
        else []
    )
    trip_ids = [t.id for t in trips]
    members = (
        db.query(OrganizationMember).filter(OrganizationMember.organization_id.in_(org_ids)).all()
        if org_ids
        else []
    )
    policies = (
        db.query(PolicyRule).filter(PolicyRule.organization_id.in_(org_ids)).all() if org_ids else []
    )
    ledger_charges = (
        db.query(FinancialLedger)
        .filter(FinancialLedger.trip_id.in_(trip_ids), FinancialLedger.entry_type == "charge")
        .all()
        if trip_ids
        else []
    )
    pending_plans = (
        db.query(RecoveryPlan)
        .filter(RecoveryPlan.trip_id.in_(trip_ids), RecoveryPlan.status == "proposed")
        .all()
        if trip_ids
        else []
    )

    policy_rows = []
    for pr in policies:
        latest_ver = (
            db.query(PolicyVersion)
            .filter(PolicyVersion.policy_rule_id == pr.id)
            .order_by(PolicyVersion.version_number.desc())
            .first()
        )
        policy_rows.append(
            {
                "id": pr.id,
                "organization_id": pr.organization_id,
                "name": pr.name,
                "scope": pr.scope,
                "is_active": pr.is_active,
                "rules": latest_ver.rules_json if latest_ver else {},
            }
        )

    return {
        "organizations": [
            {"id": o.id, "name": o.name, "slug": o.slug, "currency": o.default_currency}
            for o in corp_orgs
        ],
        "metrics": {
            "employees_enrolled": len(members),
            "active_corporate_trips": len([t for t in trips if t.status in ("active", "disrupted")]),
            "pending_approvals": len(pending_plans),
            "total_travel_spend_minor": sum(e.amount_minor for e in ledger_charges),
            "active_policies_count": len(policy_rows),
        },
        "employees": [
            {
                "id": m.id,
                "full_name": m.user.full_name,
                "email": m.user.email,
                "role_code": m.role.code,
                "spending_limit_minor": m.spending_limit_minor,
                "status": m.status,
            }
            for m in members
        ],
        "trips": [
            {
                "id": t.id,
                "reference_code": t.reference_code,
                "title": t.title,
                "origin_city": t.origin_city,
                "destination_city": t.destination_city,
                "start_date": t.start_date.isoformat(),
                "end_date": t.end_date.isoformat(),
                "status": t.status,
            }
            for t in trips
        ],
        "policies": policy_rows,
        "approval_queue": [
            {
                "plan_id": p.id,
                "trip_id": p.trip_id,
                "title": p.title,
                "net_delta_minor": p.net_delta_minor,
                "currency": p.currency,
                "status": p.status,
            }
            for p in pending_plans
        ],
    }


@router.get("/corporate/policies")
def list_corporate_policies_endpoint(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    overview = corporate_overview_endpoint(user=user, db=db)
    return {"policies": overview["policies"]}


@router.post("/corporate/policies", status_code=201)
def create_corporate_policy_endpoint(
    payload: CorporatePolicyCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = get_organization_for_member(db, payload.organization_id, user)
    membership = get_active_membership(db, org.id, user.id)
    if not membership or membership.role.code not in ("org_admin", "corporate_manager"):
        raise ApiError(403, "INSUFFICIENT_ROLE", "Only org_admin or corporate_manager can manage travel policies.")

    rule = PolicyRule(
        organization_id=org.id,
        scope=payload.scope,
        name=payload.name,
        is_active=True,
    )
    db.add(rule)
    db.flush()
    db.add(
        PolicyVersion(
            policy_rule_id=rule.id,
            version_number=1,
            rules_json=payload.rules_json,
        )
    )
    record_audit_event(
        db,
        entity_type="policy_rule",
        entity_id=rule.id,
        action="corporate.policy_created",
        actor_user_id=user.id,
        organization_id=org.id,
        metadata={"name": rule.name, "scope": rule.scope},
    )
    db.commit()
    return {"policy": {"id": rule.id, "name": rule.name, "scope": rule.scope, "rules": payload.rules_json}}


@router.get("/admin/overview")
def admin_overview_endpoint(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    is_platform_admin = user.account_type == "platform_admin"
    admin_memberships = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.user_id == user.id, OrganizationMember.status == "active")
        .all()
    )
    has_org_admin = any(m.role.code == "org_admin" for m in admin_memberships)
    if not is_platform_admin and not has_org_admin:
        raise ApiError(
            403,
            "ADMIN_ACCESS_REQUIRED",
            "Platform admin or organization admin permissions are required to view operational telemetry.",
        )

    ensure_standard_providers(db)
    db.commit()

    providers = db.query(Provider).order_by(Provider.category).all()
    recent_audit = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(30).all()
    tickets = db.query(SupportTicket).order_by(SupportTicket.created_at.desc()).limit(20).all()

    if is_platform_admin:
        users_list = db.query(User).order_by(User.created_at.desc()).limit(50).all()
        orgs_list = db.query(Organization).order_by(Organization.created_at.desc()).limit(50).all()
        bookings_count = db.query(func.count(Booking.id)).scalar() or 0
        disruptions_count = db.query(func.count(Disruption.id)).scalar() or 0
        refunds = db.query(Refund).all()
        ledger_entries = db.query(FinancialLedger).all()
    else:
        org_ids = [m.organization_id for m in admin_memberships if m.role.code == "org_admin"]
        orgs_list = db.query(Organization).filter(Organization.id.in_(org_ids)).all()
        member_user_ids = [
            m.user_id for m in db.query(OrganizationMember).filter(OrganizationMember.organization_id.in_(org_ids)).all()
        ]
        users_list = db.query(User).filter(User.id.in_(member_user_ids)).all() if member_user_ids else [user]
        trip_ids = [t.id for t in db.query(Trip).filter(Trip.organization_id.in_(org_ids)).all()]
        bookings_count = db.query(func.count(Booking.id)).filter(Booking.trip_id.in_(trip_ids)).scalar() if trip_ids else 0
        disruptions_count = db.query(func.count(Disruption.id)).filter(Disruption.trip_id.in_(trip_ids)).scalar() if trip_ids else 0
        b_ids = [b.id for b in db.query(Booking).filter(Booking.trip_id.in_(trip_ids)).all()] if trip_ids else []
        refunds = db.query(Refund).filter(Refund.booking_id.in_(b_ids)).all() if b_ids else []
        ledger_entries = db.query(FinancialLedger).filter(FinancialLedger.trip_id.in_(trip_ids)).all() if trip_ids else []

    return {
        "scope": "platform_wide" if is_platform_admin else "org_admin_scoped",
        "metrics": {
            "users_count": len(users_list),
            "organizations_count": len(orgs_list),
            "active_providers": len([p for p in providers if p.is_active]),
            "bookings_count": bookings_count,
            "disruptions_count": disruptions_count,
            "total_volume_minor": sum(e.amount_minor for e in ledger_entries if e.entry_type == "charge"),
            "pending_refunds_minor": sum(r.amount_minor for r in refunds if r.status != "REFUND_COMPLETED" and r.status != "REFUND_REJECTED"),
        },
        "users": [
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "account_type": u.account_type,
                "is_active": u.is_active,
            }
            for u in users_list
        ],
        "organizations": [
            {
                "id": o.id,
                "name": o.name,
                "org_type": o.org_type,
                "default_currency": o.default_currency,
            }
            for o in orgs_list
        ],
        "providers": [
            {
                "id": p.id,
                "code": p.code,
                "name": p.name,
                "category": p.category,
                "mode": p.mode,
                "is_active": p.is_active,
                "requests_logged": db.query(func.count(ProviderRequest.id))
                .filter(ProviderRequest.provider_id == p.id)
                .scalar()
                or 0,
            }
            for p in providers
        ],
        "support_tickets": [
            {
                "id": t.id,
                "trip_id": t.trip_id,
                "priority": t.priority,
                "status": t.status,
                "summary": t.summary,
                "created_at": t.created_at.isoformat(),
            }
            for t in tickets
        ],
        "audit_logs": [
            {
                "id": a.id,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "action": a.action,
                "metadata": a.metadata_json,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_audit
        ],
    }


@router.get("/admin/providers")
def admin_providers_alias(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return admin_overview_endpoint(user=user, db=db)
