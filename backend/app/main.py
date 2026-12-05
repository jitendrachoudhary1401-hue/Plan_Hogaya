import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import Base, SessionLocal, engine, get_db
from app.core.errors import ApiError, error_response
from app.core.redis_client import check_redis_health
from app.modules.bookings.router import router as bookings_router
from app.modules.finance.router import router as finance_router
from app.modules.identity.router import auth_router, org_router
from app.modules.identity.service import ensure_standard_roles
from app.modules.operations.router import router as operations_router
from app.modules.providers.router import providers_router, search_router
from app.modules.providers.service import ensure_standard_providers
from app.modules.recovery.router import router as recovery_router
from app.modules.trips.router import router as trips_router

# Register all domain models for metadata creation
import app.modules.bookings.models  # noqa: F401
import app.modules.finance.models  # noqa: F401
import app.modules.identity.models  # noqa: F401
import app.modules.operations.models  # noqa: F401
import app.modules.providers.models  # noqa: F401
import app.modules.recovery.models  # noqa: F401
import app.modules.trips.models  # noqa: F401

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("plan_hogaya")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_standard_roles(db)
        ensure_standard_providers(db)
        db.commit()
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="Plan_Hogaya — Unified Travel Booking, Connected Itinerary & Disruption Recovery Engine",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = request_id
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = round((time.perf_counter() - start) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    logger.info(
        "request_id=%s method=%s path=%s status=%s duration_ms=%s",
        request_id,
        request.method,
        request.url.path,
        response.status_code,
        duration_ms,
    )
    return response


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return error_response(request, exc.status_code, exc.code, exc.message, exc.details)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return error_response(request, exc.status_code, "HTTP_ERROR", str(exc.detail))


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return error_response(
        request,
        422,
        "VALIDATION_ERROR",
        "Request payload failed validation.",
        exc.errors(),
    )


@app.get("/health")
@app.get("/api/v1/health")
def health_check():
    return {"status": "ok", "service": settings.app_name, "environment": settings.app_env}


@app.get("/api/v1/ready")
def readiness_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ready", "database": "connected", "redis": check_redis_health()}


app.include_router(auth_router, prefix="/api/v1")
app.include_router(org_router, prefix="/api/v1")
app.include_router(trips_router, prefix="/api/v1")
app.include_router(search_router, prefix="/api/v1")
app.include_router(providers_router, prefix="/api/v1")
app.include_router(bookings_router, prefix="/api/v1")
app.include_router(finance_router, prefix="/api/v1")
app.include_router(recovery_router, prefix="/api/v1")
app.include_router(operations_router, prefix="/api/v1")
