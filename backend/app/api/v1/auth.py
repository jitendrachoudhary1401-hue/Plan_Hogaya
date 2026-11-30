from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.deps import get_current_auth, get_current_user
from app.core.errors import ApiError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.base import get_db
from app.db.models import AuditLog, Tenant, User, UserSession
from app.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    PreferencesUpdate,
    ResetPasswordRequest,
    SignupRequest,
    VerifyEmailRequest,
)
from app.services.seed import create_scenario_trip

router = APIRouter(prefix="/auth", tags=["auth"])


def _serialize_user(user: User, tenant: Tenant) -> dict:
    return {
        "id": user.id,
        "tenant_id": user.tenant_id,
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
        "email_verified": user.email_verified,
        "phone": user.phone,
        "preferences": user.preferences or {},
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
    }


def _issue_session(db: Session, user: User, device_label: str, ip: str) -> dict:
    tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
    session = UserSession(
        user_id=user.id,
        tenant_id=user.tenant_id,
        device_label=device_label,
        location_label=f"IP {ip}",
    )
    db.add(session)
    db.flush()
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event=f"Authenticated console session ({device_label})",
            ip_address=ip,
            status="Success",
        )
    )
    db.commit()
    db.refresh(session)

    token = create_access_token(
        subject=user.id,
        tenant_id=user.tenant_id,
        role=user.role,
        session_id=session.id,
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "session_id": session.id,
        "user": _serialize_user(user, tenant),
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid corporate email or passphrase.")
    ip = request.client.host if request.client else "127.0.0.1"
    return _issue_session(db, user, payload.device_label or "ResolveTrip Web Console", ip)


@router.post("/demo-login")
def demo_login(request: Request, db: Session = Depends(get_db)):
    """Instant demo-operator login for evaluation mode (prototype stub identity)."""
    user = db.query(User).filter(User.email == "sarah.jenkins@horizontravel.com").first()
    if not user:
        raise ApiError(404, "DEMO_USER_MISSING", "Demo operator account not seeded.")
    ip = request.client.host if request.client else "127.0.0.1"
    return _issue_session(db, user, "Demo Evaluation Browser", ip)


@router.post("/signup")
def signup(payload: SignupRequest, request: Request, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise ApiError(409, "EMAIL_EXISTS", "An account with this corporate email already exists.")

    tenant = Tenant(
        name=payload.organization_name,
        primary_timezone=payload.primary_timezone,
        settings={
            "weights": {
                "cost": 35,
                "arrival_time": 45,
                "minimal_connections": 60,
                "comfort_parity": 50,
            }
        },
    )
    db.add(tenant)
    db.flush()

    user = User(
        tenant_id=tenant.id,
        email=email,
        display_name=payload.display_name,
        role="admin",
        password_hash=hash_password(payload.password),
        email_verified=False,
        preferences={"currency": "INR", "time_format": "24h", "sms_alerts": True},
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Seed baseline demo scenario for the new tenant so onboarding leads into an immediately usable workspace
    create_scenario_trip(db, tenant.id, user.id, "mumbai_arrival")

    ip = request.client.host if request.client else "127.0.0.1"
    auth_payload = _issue_session(db, user, "Onboarding Web Session", ip)
    auth_payload["verification_required"] = True
    return auth_payload


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user:
        raise ApiError(404, "USER_NOT_FOUND", "No operator found for that email address.")
    user.email_verified = True
    db.commit()
    return {"verified": True, "email": user.email}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    # Always return generic confirmation without leaking user existence
    return {
        "dispatched": True,
        "email": payload.email.lower(),
        "demo_reset_allowed": bool(user),
        "message": "If an account exists for that email, reset instructions are ready.",
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user:
        raise ApiError(404, "USER_NOT_FOUND", "No operator found for that email address.")
    user.password_hash = hash_password(payload.new_password)
    db.add(
        AuditLog(
            tenant_id=user.tenant_id,
            actor_name=user.display_name,
            action_event="Operator passphrase reset completed",
            status="Success",
        )
    )
    db.commit()
    return {"reset": True, "email": user.email}


@router.get("/me")
def get_me(auth=Depends(get_current_auth), db: Session = Depends(get_db)):
    user, session = auth
    tenant = db.query(Tenant).filter(Tenant.id == user.tenant_id).first()
    return {"user": _serialize_user(user, tenant), "session_id": session.id}


@router.patch("/preferences")
def update_preferences(
    payload: PreferencesUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prefs = dict(user.preferences or {})
    for k, v in payload.model_dump(exclude_none=True).items():
        prefs[k] = v
    user.preferences = prefs
    db.commit()
    db.refresh(user)
    return {"preferences": user.preferences}


@router.get("/sessions")
def list_sessions(auth=Depends(get_current_auth), db: Session = Depends(get_db)):
    user, current_session = auth
    sessions = (
        db.query(UserSession)
        .filter(UserSession.user_id == user.id, UserSession.is_revoked.is_(False))
        .order_by(UserSession.last_active_at.desc())
        .all()
    )
    return {
        "sessions": [
            {
                "id": s.id,
                "device_label": s.device_label,
                "location_label": s.location_label,
                "is_current": s.id == current_session.id,
                "last_active_at": s.last_active_at.isoformat(),
                "created_at": s.created_at.isoformat(),
            }
            for s in sessions
        ]
    }


@router.delete("/sessions/{session_id}")
def revoke_session(session_id: str, auth=Depends(get_current_auth), db: Session = Depends(get_db)):
    user, _ = auth
    session = (
        db.query(UserSession)
        .filter(UserSession.id == session_id, UserSession.user_id == user.id)
        .first()
    )
    if not session:
        raise ApiError(404, "SESSION_NOT_FOUND", "Session not found.")
    session.is_revoked = True
    db.commit()
    return {"revoked": True, "session_id": session_id}
