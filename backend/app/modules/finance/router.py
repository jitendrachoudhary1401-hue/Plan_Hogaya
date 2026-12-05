from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.modules.bookings.models import Booking
from app.modules.finance.models import FinancialLedger, PaymentIntent, Refund
from app.modules.finance.schemas import (
    PaymentIntentCreateRequest,
    PolicyEvaluateRequest,
    RefundCreateRequest,
)
from app.modules.finance.service import (
    create_idempotent_payment_intent,
    evaluate_booking_policy,
    get_trip_ledger,
    request_booking_refund,
    serialize_payment_intent,
    serialize_refund,
)
from app.modules.identity.models import User
from app.modules.identity.service import get_current_user
from app.modules.trips.service import get_trip_for_user, list_trips_for_user

router = APIRouter(tags=["finance"])


@router.post("/policies/evaluate")
def evaluate_policy_endpoint(
    payload: PolicyEvaluateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == payload.booking_id).first()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")
    trip = get_trip_for_user(db, booking.trip_id, user)
    return {"evaluation": evaluate_booking_policy(db, booking=booking, trip=trip, action=payload.action)}


@router.post("/payments/intents", status_code=201)
def create_payment_intent_endpoint(
    payload: PaymentIntentCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, payload.trip_id, user)
    return create_idempotent_payment_intent(
        db,
        trip=trip,
        user_id=user.id,
        amount_minor=payload.amount_minor,
        currency=payload.currency,
        purpose=payload.purpose,
        idempotency_key=payload.idempotency_key,
        capture_immediately=payload.capture_immediately,
    )


@router.post("/bookings/{booking_id}/refunds", status_code=201)
def request_refund_endpoint(
    booking_id: str,
    payload: RefundCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")
    trip = get_trip_for_user(db, booking.trip_id, user)
    refund = request_booking_refund(
        db,
        booking=booking,
        trip=trip,
        actor_id=user.id,
        reason=payload.reason,
    )
    return {"refund": serialize_refund(refund)}


@router.get("/trips/{trip_id}/ledger")
def get_trip_ledger_endpoint(
    trip_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = get_trip_for_user(db, trip_id, user)
    return get_trip_ledger(db, trip)


@router.get("/finance/summary")
def get_user_finance_summary(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trips = list_trips_for_user(db, user)
    trip_ids = [t.id for t in trips]
    if not trip_ids:
        return {"payments": [], "refunds": [], "total_spend_minor": 0, "pending_refunds_minor": 0}

    intents = (
        db.query(PaymentIntent)
        .filter(PaymentIntent.trip_id.in_(trip_ids))
        .order_by(PaymentIntent.created_at.desc())
        .limit(30)
        .all()
    )
    bookings = db.query(Booking).filter(Booking.trip_id.in_(trip_ids)).all()
    booking_ids = [b.id for b in bookings]
    refunds = db.query(Refund).filter(Refund.booking_id.in_(booking_ids)).all() if booking_ids else []
    ledger_charges = (
        db.query(FinancialLedger)
        .filter(FinancialLedger.trip_id.in_(trip_ids), FinancialLedger.entry_type == "charge")
        .all()
    )
    return {
        "total_spend_minor": sum(e.amount_minor for e in ledger_charges),
        "pending_refunds_minor": sum(r.amount_minor for r in refunds if r.status != "REFUND_COMPLETED" and r.status != "REFUND_REJECTED"),
        "payments": [serialize_payment_intent(i) for i in intents],
        "refunds": [serialize_refund(r) for r in refunds],
    }
