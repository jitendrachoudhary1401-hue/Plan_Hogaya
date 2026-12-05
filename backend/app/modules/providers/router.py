from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.providers.models import Provider, ProviderRequest
from app.modules.providers.schemas import SearchOffersRequest
from app.modules.providers.service import ensure_standard_providers, search_offers

search_router = APIRouter(prefix="/search", tags=["search"])
providers_router = APIRouter(prefix="/providers", tags=["providers"])


@search_router.post("/{category}")
def search_category_offers(
    category: str,
    payload: SearchOffersRequest,
    db: Session = Depends(get_db),
):
    return search_offers(
        db,
        category=category,
        origin=payload.origin,
        destination=payload.destination,
        travel_date=payload.travel_date,
        guests=payload.guests,
        cabin_or_class=payload.cabin_or_class,
        refundable_only=payload.refundable_only,
        max_price_minor=payload.max_price_minor,
        sort_by=payload.sort_by,
    )


@providers_router.get("")
def list_providers(db: Session = Depends(get_db)):
    ensure_standard_providers(db)
    db.commit()
    providers = db.query(Provider).order_by(Provider.category, Provider.name).all()
    recent_requests = db.query(ProviderRequest).order_by(ProviderRequest.created_at.desc()).limit(25).all()
    return {
        "providers": [
            {
                "id": p.id,
                "code": p.code,
                "name": p.name,
                "category": p.category,
                "mode": p.mode,
                "is_active": p.is_active,
                "capabilities": {
                    "supports_search": p.capability.supports_search if p.capability else False,
                    "supports_hold": p.capability.supports_hold if p.capability else False,
                    "supports_modify": p.capability.supports_modify if p.capability else False,
                    "supports_cancel": p.capability.supports_cancel if p.capability else False,
                    "supports_cab_reallocation": p.capability.supports_cab_reallocation if p.capability else False,
                    "metadata": p.capability.metadata_json if p.capability else {},
                },
            }
            for p in providers
        ],
        "recent_requests_count": len(recent_requests),
    }
