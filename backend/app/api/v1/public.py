import secrets
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import DemoRequest
from app.schemas import PublicDemoRequestCreate

router = APIRouter(prefix="/public", tags=["public"])


@router.post("/demo-requests")
def submit_demo_request(payload: PublicDemoRequestCreate, db: Session = Depends(get_db)):
    req = DemoRequest(
        full_name=payload.full_name,
        work_email=payload.work_email,
        company_name=payload.company_name,
        primary_role=payload.primary_role,
        gds_systems=payload.gds_systems,
        notes=payload.notes,
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {
        "id": req.id,
        "status": "received",
        "sandbox_reference": f"SBX-{secrets.token_hex(4).upper()}",
        "message": "Demo request logged. You may immediately explore the interactive demo workspace.",
    }
