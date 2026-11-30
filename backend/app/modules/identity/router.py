from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.identity.models import User
from app.modules.identity.schemas import (
    LoginRequest,
    OrganizationCreateRequest,
    OrganizationMemberAddRequest,
    RegisterRequest,
)
from app.modules.identity.service import (
    add_organization_member,
    authenticate_user,
    create_organization,
    get_current_user,
    get_organization_for_member,
    list_user_organizations,
    register_user,
)

auth_router = APIRouter(prefix="/auth", tags=["identity-auth"])
org_router = APIRouter(prefix="/organizations", tags=["identity-organizations"])


def _serialize_user(user: User, db: Session) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "account_type": user.account_type,
        "is_verified": user.is_verified,
        "organizations": list_user_organizations(db, user),
    }


@auth_router.post("/register", status_code=201)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else None
    user, token = register_user(
        db,
        email=payload.email,
        password=payload.password,
        full_name=payload.full_name,
        phone=payload.phone,
        account_type=payload.account_type,
        ip_address=ip,
    )
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user, db)}


@auth_router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else None
    user, token = authenticate_user(db, email=payload.email, password=payload.password, ip_address=ip)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user, db)}


@auth_router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": _serialize_user(user, db)}


@org_router.get("")
def list_my_organizations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"organizations": list_user_organizations(db, user)}


@org_router.post("", status_code=201)
def create_org(
    payload: OrganizationCreateRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    org = create_organization(
        db,
        creator=user,
        name=payload.name,
        org_type=payload.org_type,
        gstin_or_tax_id=payload.gstin_or_tax_id,
        default_currency=payload.default_currency,
        default_timezone=payload.default_timezone,
        ip_address=ip,
    )
    return {
        "organization": {
            "id": org.id,
            "name": org.name,
            "org_type": org.org_type,
            "slug": org.slug,
            "gstin_or_tax_id": org.gstin_or_tax_id,
            "default_currency": org.default_currency,
            "default_timezone": org.default_timezone,
        }
    }


@org_router.get("/{org_id}")
def get_org_detail(org_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    org = get_organization_for_member(db, org_id, user)
    return {
        "organization": {
            "id": org.id,
            "name": org.name,
            "org_type": org.org_type,
            "slug": org.slug,
            "gstin_or_tax_id": org.gstin_or_tax_id,
            "default_currency": org.default_currency,
            "default_timezone": org.default_timezone,
            "members": [
                {
                    "id": m.id,
                    "user_id": m.user_id,
                    "email": m.user.email,
                    "full_name": m.user.full_name,
                    "role_code": m.role.code,
                    "role_name": m.role.name,
                    "status": m.status,
                    "spending_limit_minor": m.spending_limit_minor,
                }
                for m in org.members
            ],
        }
    }


@org_router.post("/{org_id}/members", status_code=201)
def add_member(
    org_id: str,
    payload: OrganizationMemberAddRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    member = add_organization_member(
        db,
        organization_id=org_id,
        actor=user,
        email=payload.email,
        full_name=payload.full_name,
        role_code=payload.role_code,
        spending_limit_minor=payload.spending_limit_minor,
        ip_address=ip,
    )
    return {
        "member": {
            "id": member.id,
            "user_id": member.user_id,
            "email": member.user.email,
            "full_name": member.user.full_name,
            "role_code": member.role.code,
            "role_name": member.role.name,
            "status": member.status,
            "spending_limit_minor": member.spending_limit_minor,
        }
    }
