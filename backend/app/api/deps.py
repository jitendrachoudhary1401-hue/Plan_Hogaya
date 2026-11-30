from datetime import datetime, timezone
from typing import Tuple

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import decode_access_token
from app.db.base import get_db
from app.db.models import User, UserSession

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_auth(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Tuple[User, UserSession]:
    if not creds or not creds.credentials:
        raise ApiError(401, "AUTH_REQUIRED", "Authentication bearer token is required.")

    try:
        payload = decode_access_token(creds.credentials)
    except Exception:
        raise ApiError(401, "INVALID_TOKEN", "Session token is invalid or expired.")

    user_id = payload.get("sub")
    session_id = payload.get("sid")
    tenant_id = payload.get("tenant_id")
    if not user_id or not session_id or not tenant_id:
        raise ApiError(401, "INVALID_TOKEN", "Malformed authentication claims.")

    session = (
        db.query(UserSession)
        .filter(UserSession.id == session_id, UserSession.user_id == user_id)
        .first()
    )
    if not session or session.is_revoked:
        raise ApiError(401, "SESSION_REVOKED", "Console session has been revoked or expired.")

    user = db.query(User).filter(User.id == user_id, User.tenant_id == tenant_id).first()
    if not user:
        raise ApiError(401, "USER_NOT_FOUND", "Authenticated operator no longer exists.")

    session.last_active_at = datetime.now(timezone.utc)
    db.commit()
    return user, session


def get_current_user(auth: Tuple[User, UserSession] = Depends(get_current_auth)) -> User:
    return auth[0]


def require_manager_or_admin(user: User = Depends(get_current_user)) -> User:
    if user.role not in ("manager", "admin"):
        raise ApiError(
            403,
            "INSUFFICIENT_ROLE",
            "This operation requires Ops Lead (manager) or Super Admin privilege.",
        )
    return user
