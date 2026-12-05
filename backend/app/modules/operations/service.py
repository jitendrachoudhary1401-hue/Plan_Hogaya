from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from app.modules.operations.models import AuditLog, Notification, SupportTicket


def record_audit_event(
    db: Session,
    *,
    entity_type: str,
    entity_id: str,
    action: str,
    actor_user_id: Optional[str] = None,
    organization_id: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    entry = AuditLog(
        organization_id=organization_id,
        actor_user_id=actor_user_id,
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        metadata_json=metadata or {},
        ip_address=ip_address,
    )
    db.add(entry)
    return entry


def create_notification(
    db: Session,
    *,
    user_id: str,
    trip_id: Optional[str],
    title: str,
    body: str,
    channel: str = "in_app",
) -> Notification:
    note = Notification(
        user_id=user_id,
        trip_id=trip_id,
        channel=channel,
        title=title,
        body=body,
    )
    db.add(note)
    return note


def list_user_notifications(db: Session, user_id: str) -> List[Notification]:
    return (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )


def create_support_ticket(
    db: Session,
    *,
    trip_id: str,
    created_by_user_id: str,
    summary: str,
    priority: str = "medium",
    disruption_id: Optional[str] = None,
) -> SupportTicket:
    ticket = SupportTicket(
        trip_id=trip_id,
        disruption_id=disruption_id,
        created_by_user_id=created_by_user_id,
        priority=priority,
        status="open",
        summary=summary,
    )
    db.add(ticket)
    db.flush()
    return ticket
