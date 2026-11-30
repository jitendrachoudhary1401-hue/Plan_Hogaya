import re
import secrets
from typing import Dict, List, Optional

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.modules.identity.models import Organization, OrganizationMember, Role, Traveler, User
from app.modules.operations.service import record_audit_event

bearer_scheme = HTTPBearer(auto_error=False)

STANDARD_ROLES: Dict[str, tuple[str, dict]] = {
    "org_admin": ("Organization Admin", {"org": "*", "members": "*", "trips": "*"}),
    "agency_agent": ("Travel Agency Agent", {"trips": "rw", "bookings": "rw", "recovery": "rw"}),
    "corporate_manager": ("Corporate Travel Manager", {"trips": "rw", "approvals": "rw", "policies": "r"}),
    "finance_viewer": ("Finance & Audit Viewer", {"ledger": "r", "invoices": "r", "trips": "r"}),
    "traveler": ("Traveler", {"trips": "r", "approvals": "self"}),
}


def ensure_standard_roles(db: Session) -> Dict[str, Role]:
    existing = {r.code: r for r in db.query(Role).all()}
    created = False
    for code, (name, perms) in STANDARD_ROLES.items():
        if code not in existing:
            role = Role(code=code, name=name, permissions=perms)
            db.add(role)
            existing[code] = role
            created = True
    if created:
        db.flush()
    return existing


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "org"
    return f"{base}-{secrets.token_hex(3)}"


def register_user(
    db: Session,
    *,
    email: str,
    password: str,
    full_name: str,
    phone: Optional[str],
    account_type: str,
    ip_address: Optional[str] = None,
) -> tuple[User, str]:
    normalized_email = email.strip().lower()
    if db.query(User).filter(User.email == normalized_email).first():
        raise ApiError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.")

    user = User(
        email=normalized_email,
        password_hash=hash_password(password),
        full_name=full_name.strip(),
        phone=phone,
        account_type=account_type,
        is_verified=True,
        is_active=True,
    )
    db.add(user)
    db.flush()

    # Create default personal traveler profile for B2C / traveler identity
    db.add(
        Traveler(
            user_id=user.id,
            organization_id=None,
            full_name=user.full_name,
            email=user.email,
            phone=user.phone,
        )
    )
    record_audit_event(
        db,
        entity_type="user",
        entity_id=user.id,
        action="user.registered",
        actor_user_id=user.id,
        metadata={"account_type": account_type},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(user)
    token = create_access_token(user_id=user.id, account_type=user.account_type)
    return user, token


def authenticate_user(
    db: Session,
    *,
    email: str,
    password: str,
    ip_address: Optional[str] = None,
) -> tuple[User, str]:
    normalized_email = email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not verify_password(password, user.password_hash):
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    if not user.is_active:
        raise ApiError(403, "ACCOUNT_DISABLED", "This account has been deactivated.")

    record_audit_event(
        db,
        entity_type="user",
        entity_id=user.id,
        action="user.logged_in",
        actor_user_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    token = create_access_token(user_id=user.id, account_type=user.account_type)
    return user, token


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not creds or not creds.credentials:
        raise ApiError(401, "AUTH_REQUIRED", "Bearer authentication token is required.")
    try:
        payload = decode_access_token(creds.credentials)
    except Exception:
        raise ApiError(401, "INVALID_TOKEN", "Authentication token is invalid or expired.")

    user_id = payload.get("sub")
    if not user_id:
        raise ApiError(401, "INVALID_TOKEN", "Token subject claim is missing.")

    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        raise ApiError(401, "USER_NOT_FOUND", "Authenticated user not found or inactive.")
    return user


def create_organization(
    db: Session,
    *,
    creator: User,
    name: str,
    org_type: str,
    gstin_or_tax_id: Optional[str],
    default_currency: str,
    default_timezone: str,
    ip_address: Optional[str] = None,
) -> Organization:
    roles = ensure_standard_roles(db)
    org = Organization(
        name=name.strip(),
        org_type=org_type,
        slug=_slugify(name),
        gstin_or_tax_id=gstin_or_tax_id,
        default_currency=default_currency.upper(),
        default_timezone=default_timezone,
        settings={},
    )
    db.add(org)
    db.flush()

    membership = OrganizationMember(
        organization_id=org.id,
        user_id=creator.id,
        role_id=roles["org_admin"].id,
        status="active",
    )
    db.add(membership)
    record_audit_event(
        db,
        entity_type="organization",
        entity_id=org.id,
        action="organization.created",
        actor_user_id=creator.id,
        organization_id=org.id,
        metadata={"org_type": org_type},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(org)
    return org


def get_active_membership(db: Session, organization_id: str, user_id: str) -> Optional[OrganizationMember]:
    return (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == organization_id,
            OrganizationMember.user_id == user_id,
            OrganizationMember.status == "active",
        )
        .first()
    )


def get_organization_for_member(db: Session, organization_id: str, user: User) -> Organization:
    org = db.query(Organization).filter(Organization.id == organization_id).first()
    if not org:
        raise ApiError(404, "ORGANIZATION_NOT_FOUND", "Organization not found.")
    membership = get_active_membership(db, organization_id, user.id)
    if not membership:
        raise ApiError(403, "ORGANIZATION_FORBIDDEN", "You do not have access to this organization.")
    return org


def add_organization_member(
    db: Session,
    *,
    organization_id: str,
    actor: User,
    email: str,
    full_name: Optional[str],
    role_code: str,
    spending_limit_minor: Optional[int],
    ip_address: Optional[str] = None,
) -> OrganizationMember:
    org = get_organization_for_member(db, organization_id, actor)
    actor_membership = get_active_membership(db, org.id, actor.id)
    if not actor_membership or actor_membership.role.code != "org_admin":
        raise ApiError(403, "INSUFFICIENT_ROLE", "Only an org_admin can add or manage organization members.")

    roles = ensure_standard_roles(db)
    role = roles.get(role_code)
    if not role:
        raise ApiError(422, "INVALID_ROLE", f"Unknown role '{role_code}'.")

    normalized_email = email.strip().lower()
    target_user = db.query(User).filter(User.email == normalized_email).first()
    if not target_user:
        if not full_name:
            raise ApiError(
                422,
                "MEMBER_USER_NOT_FOUND",
                "No existing user found for that email; provide full_name to provision an invited account.",
            )
        target_user = User(
            email=normalized_email,
            password_hash=hash_password(secrets.token_urlsafe(16)),
            full_name=full_name.strip(),
            account_type="b2b_user",
            is_verified=False,
            is_active=True,
        )
        db.add(target_user)
        db.flush()

    existing_member = (
        db.query(OrganizationMember)
        .filter(
            OrganizationMember.organization_id == org.id,
            OrganizationMember.user_id == target_user.id,
        )
        .first()
    )
    if existing_member:
        raise ApiError(409, "MEMBER_ALREADY_EXISTS", "User is already a member of this organization.")

    member = OrganizationMember(
        organization_id=org.id,
        user_id=target_user.id,
        role_id=role.id,
        status="active",
        spending_limit_minor=spending_limit_minor,
    )
    db.add(member)
    db.flush()

    record_audit_event(
        db,
        entity_type="organization_member",
        entity_id=member.id,
        action="organization.member_added",
        actor_user_id=actor.id,
        organization_id=org.id,
        metadata={"target_user_id": target_user.id, "role_code": role_code},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(member)
    return member


def list_user_organizations(db: Session, user: User) -> List[dict]:
    memberships = (
        db.query(OrganizationMember)
        .filter(OrganizationMember.user_id == user.id, OrganizationMember.status == "active")
        .all()
    )
    return [
        {
            "id": m.organization.id,
            "name": m.organization.name,
            "org_type": m.organization.org_type,
            "slug": m.organization.slug,
            "default_currency": m.organization.default_currency,
            "default_timezone": m.organization.default_timezone,
            "my_role": m.role.code,
        }
        for m in memberships
    ]
