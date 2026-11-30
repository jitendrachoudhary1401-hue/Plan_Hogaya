import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_manager_or_admin
from app.core.errors import ApiError
from app.core.security import hash_password
from app.db.base import get_db
from app.db.models import ApiToken, AuditLog, Tenant, User
from app.schemas import ApiTokenCreateRequest, InviteAgentRequest, OrgUpdateRequest

router = APIRouter(prefix="/org", tags=["organization"])


@router.get("")
def get_organization(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
    members = db.query(User).filter(User.tenant_id == user.tenant_id).order_by(User.created_at.asc()).all()
    tokens = (
        db.query(ApiToken)
        .filter(ApiToken.tenant_id == user.tenant_id, ApiToken.status != "revoked")
        .order_by(ApiToken.created_at.desc())
        .all()
    )
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.tenant_id == user.tenant_id)
        .order_by(AuditLog.created_at.desc())
        .limit(25)
        .all()
    )
    return {
        "tenant": {
            "id": tenant.id,
            "name": tenant.name,
            "org_type": tenant.org_type,
            "seat_tier": tenant.seat_tier,
            "hq_country": tenant.hq_country,
            "primary_timezone": tenant.primary_timezone,
            "auto_sync_iata": tenant.auto_sync_iata,
            "settings": tenant.settings or {},
        },
        "members": [
            {
                "id": m.id,
                "display_name": m.display_name,
                "email": m.email,
                "role": m.role,
                "email_verified": m.email_verified,
            }
            for m in members
        ],
        "tokens": [
            {
                "id": t.id,
                "name": t.name,
                "scope": t.scope,
                "token_prefix": t.token_prefix,
                "status": t.status,
                "expires_at": t.expires_at.isoformat(),
            }
            for t in tokens
        ],
        "audit_logs": [
            {
                "id": l.id,
                "actor_name": l.actor_name,
                "action_event": l.action_event,
                "ip_address": l.ip_address,
                "status": l.status,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ],
    }


@router.patch("")
def update_organization(
    payload: OrgUpdateRequest,
    user: User = Depends(require_manager_or_admin),
    db: Session = Depends(get_db),
):
    tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
    if payload.name is not None:
        tenant.name = payload.name
    if payload.org_type is not None:
        tenant.org_type = payload.org_type
    if payload.seat_tier is not None:
        tenant.seat_tier = payload.seat_tier
    if payload.hq_country is not None:
        tenant.hq_country = payload.hq_country
    if payload.primary_timezone is not None:
        tenant.primary_timezone = payload.primary_timezone
    if payload.auto_sync_iata is not None:
        tenant.auto_sync_iata = payload.auto_sync_iata
    if payload.weights is not None:
        new_settings = dict(tenant.settings or {})
        new_settings["weights"] = payload.weights.model_dump()
        tenant.settings = new_settings

    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event="Updated organization settings & recovery ranking weights",
            status="Success",
        )
    )
    db.commit()
    db.refresh(tenant)
    return {"tenant": {"id": tenant.id, "name": tenant.name, "settings": tenant.settings}}


@router.post("/members")
def invite_member(
    payload: InviteAgentRequest,
    user: User = Depends(require_manager_or_admin),
    db: Session = Depends(get_db),
):
    email = payload.email.lower()
    if db.query(User).filter(User.tenant_id == user.tenant_id, User.email == email).first():
        raise ApiError(409, "MEMBER_EXISTS", "Teammate already exists in this organization.")

    member = User(
        tenant_id=user.tenant_id,
        email=email,
        display_name=payload.display_name,
        role=payload.role,
        password_hash=hash_password(secrets.token_urlsafe(16)),
        email_verified=False,
    )
    db.add(member)
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Invited {payload.display_name} ({payload.role})",
            status="Success",
        )
    )
    db.commit()
    db.refresh(member)
    return {
        "member": {
            "id": member.id,
            "display_name": member.display_name,
            "email": member.email,
            "role": member.role,
        }
    }


@router.post("/tokens")
def create_api_token(
    payload: ApiTokenCreateRequest,
    user: User = Depends(require_manager_or_admin),
    db: Session = Depends(get_db),
):
    raw_secret = f"rt_demo_{secrets.token_hex(12)}"
    token = ApiToken(
        tenant_id=user.tenant_id,
        name=payload.name,
        scope=payload.scope,
        token_prefix=raw_secret[:18],
        status="active",
        expires_at=datetime.now(timezone.utc) + timedelta(days=180),
    )
    db.add(token)
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Generated adapter token '{payload.name}'",
            status="Success",
        )
    )
    db.commit()
    db.refresh(token)
    return {
        "token": {
            "id": token.id,
            "name": token.name,
            "scope": token.scope,
            "token_prefix": token.token_prefix,
            "plaintext_once": raw_secret,
            "status": token.status,
            "expires_at": token.expires_at.isoformat(),
        }
    }


@router.delete("/tokens/{token_id}")
def revoke_api_token(
    token_id: str,
    user: User = Depends(require_manager_or_admin),
    db: Session = Depends(get_db),
):
    token = (
        db.query(ApiToken)
        .filter(ApiToken.id == token_id, ApiToken.tenant_id == user.tenant_id)
        .first()
    )
    if not token:
        raise ApiError(404, "TOKEN_NOT_FOUND", "API token not found.")
    token.status = "revoked"
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Revoked adapter token '{token.name}'",
            status="Success",
        )
    )
    db.commit()
    return {"revoked": True, "token_id": token_id}
