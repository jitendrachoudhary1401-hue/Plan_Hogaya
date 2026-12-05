import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.bookings.models import Booking
from app.modules.finance.models import (
    FinancialLedger,
    Invoice,
    Payment,
    PaymentIntent,
    PolicyRule,
    PolicyVersion,
    Refund,
)
from app.modules.operations.service import record_audit_event
from app.modules.providers.service import execute_sandbox_provider_operation
from app.modules.trips.models import Trip


def evaluate_booking_policy(db: Session, *, booking: Booking, trip: Trip, action: str = "cancel") -> dict:
    snap = booking.cancellation_policy_snapshot or {}
    refundable = bool(snap.get("refundable", True))
    total = booking.total_amount_minor

    if action == "modify":
        mod_fee = 0 if refundable else min(total, 225000)
        return {
            "booking_id": booking.id,
            "action": "modify",
            "refundable": refundable,
            "modification_fee_minor": mod_fee,
            "estimated_refund_minor": 0,
            "penalty_minor": mod_fee,
            "currency": booking.currency,
            "policy_summary": snap.get("summary", "Standard provider modification rules apply."),
            "provenance": booking.provenance,
        }

    # Cancel evaluation
    if refundable:
        penalty_minor = int(round(total * 0.15))
        est_refund = max(0, total - penalty_minor)
    else:
        penalty_minor = total
        est_refund = 0

    corporate_cap_warning = None
    if trip.organization_id:
        rule = (
            db.query(PolicyRule)
            .filter(PolicyRule.organization_id == trip.organization_id, PolicyRule.is_active.is_(True))
            .first()
        )
        if rule:
            ver = (
                db.query(PolicyVersion)
                .filter(PolicyVersion.policy_rule_id == rule.id)
                .order_by(PolicyVersion.version_number.desc())
                .first()
            )
            max_cap = (ver.rules_json or {}).get("max_trip_spend_minor") if ver else None
            if max_cap and total > max_cap:
                corporate_cap_warning = f"Booking exceeds organization threshold of {max_cap} minor units."

    return {
        "booking_id": booking.id,
        "action": "cancel",
        "refundable": refundable,
        "modification_fee_minor": 0,
        "penalty_minor": penalty_minor,
        "estimated_refund_minor": est_refund,
        "refund_status": "ESTIMATED_REFUND",
        "currency": booking.currency,
        "corporate_cap_warning": corporate_cap_warning,
        "policy_summary": snap.get("summary", "Policy snapshot evaluated."),
        "provenance": booking.provenance,
    }


def create_idempotent_payment_intent(
    db: Session,
    *,
    trip: Trip,
    user_id: str,
    amount_minor: int,
    currency: str,
    purpose: str,
    idempotency_key: str,
    capture_immediately: bool = True,
    commit: bool = True,
) -> dict:
    existing = (
        db.query(PaymentIntent)
        .filter(PaymentIntent.idempotency_key == idempotency_key)
        .first()
    )
    if existing:
        existing_payment = (
            db.query(Payment).filter(Payment.payment_intent_id == existing.id).first()
        )
        return {
            "idempotent_replay": True,
            "payment_intent": serialize_payment_intent(existing),
            "payment": serialize_payment(existing_payment) if existing_payment else None,
        }

    intent = PaymentIntent(
        trip_id=trip.id,
        user_id=user_id,
        organization_id=trip.organization_id,
        amount_minor=amount_minor,
        currency=currency.upper(),
        purpose=purpose,
        gateway_provider="razorpay-sandbox",
        idempotency_key=idempotency_key,
        status="captured" if capture_immediately else "authorized",
    )
    db.add(intent)
    db.flush()

    payment: Optional[Payment] = None
    if capture_immediately:
        _, ref = execute_sandbox_provider_operation(
            db,
            provider_code="razorpay-sandbox",
            category="payment",
            operation="payment.capture",
            payload={"trip_id": trip.id, "amount_minor": amount_minor, "currency": currency},
        )
        payment = Payment(
            payment_intent_id=intent.id,
            gateway_payment_ref=f"pay_{ref}",
            amount_minor=amount_minor,
            currency=currency.upper(),
            status="captured",
        )
        db.add(payment)
        db.flush()

        db.add(
            FinancialLedger(
                trip_id=trip.id,
                organization_id=trip.organization_id,
                entry_type="charge",
                direction="debit",
                amount_minor=amount_minor,
                currency=currency.upper(),
                reference_table="payments",
                reference_id=payment.id,
                notes=f"Captured {purpose} via razorpay-sandbox",
            )
        )
        tax_minor = int(round(amount_minor * 0.12 / 1.12))
        subtotal_minor = amount_minor - tax_minor
        db.add(
            Invoice(
                invoice_number=f"INV-{secrets.token_hex(3).upper()}",
                trip_id=trip.id,
                organization_id=trip.organization_id,
                subtotal_minor=subtotal_minor,
                tax_minor=tax_minor,
                total_minor=amount_minor,
                currency=currency.upper(),
            )
        )

    record_audit_event(
        db,
        entity_type="payment_intent",
        entity_id=intent.id,
        action="finance.payment_captured" if capture_immediately else "finance.payment_authorized",
        actor_user_id=user_id,
        organization_id=trip.organization_id,
        metadata={"amount_minor": amount_minor, "purpose": purpose},
    )
    if commit:
        db.commit()
    return {
        "idempotent_replay": False,
        "payment_intent": serialize_payment_intent(intent),
        "payment": serialize_payment(payment) if payment else None,
    }


def request_booking_refund(
    db: Session,
    *,
    booking: Booking,
    trip: Trip,
    actor_id: str,
    reason: str,
    commit: bool = True,
) -> Refund:
    eval_res = evaluate_booking_policy(db, booking=booking, trip=trip, action="cancel")
    est_amount = eval_res["estimated_refund_minor"]
    refund = Refund(
        booking_id=booking.id,
        amount_minor=est_amount,
        currency=booking.currency,
        status="REFUND_REQUESTED" if est_amount > 0 else "REFUND_REJECTED",
        reason=reason,
    )
    db.add(refund)
    db.flush()

    if eval_res["penalty_minor"] > 0:
        db.add(
            FinancialLedger(
                trip_id=trip.id,
                organization_id=trip.organization_id,
                entry_type="cancellation_penalty",
                direction="debit",
                amount_minor=eval_res["penalty_minor"],
                currency=booking.currency,
                reference_table="refunds",
                reference_id=refund.id,
                notes=f"Cancellation fee assessed for {booking.provider_reference}",
            )
        )

    record_audit_event(
        db,
        entity_type="refund",
        entity_id=refund.id,
        action="finance.refund_requested",
        actor_user_id=actor_id,
        organization_id=trip.organization_id,
        metadata={"estimated_refund_minor": est_amount, "status": refund.status},
    )
    if commit:
        db.commit()
    return refund


def serialize_payment_intent(pi: PaymentIntent) -> dict:
    return {
        "id": pi.id,
        "trip_id": pi.trip_id,
        "amount_minor": pi.amount_minor,
        "currency": pi.currency,
        "purpose": pi.purpose,
        "gateway_provider": pi.gateway_provider,
        "idempotency_key": pi.idempotency_key,
        "status": pi.status,
        "created_at": pi.created_at.isoformat() if pi.created_at else None,
    }


def serialize_payment(p: Payment) -> dict:
    return {
        "id": p.id,
        "payment_intent_id": p.payment_intent_id,
        "gateway_payment_ref": p.gateway_payment_ref,
        "amount_minor": p.amount_minor,
        "currency": p.currency,
        "status": p.status,
        "captured_at": p.captured_at.isoformat() if p.captured_at else None,
    }


def serialize_refund(r: Refund) -> dict:
    return {
        "id": r.id,
        "booking_id": r.booking_id,
        "amount_minor": r.amount_minor,
        "currency": r.currency,
        "status": r.status,
        "provider_refund_ref": r.provider_refund_ref,
        "reason": r.reason,
        "updated_at": r.updated_at.isoformat() if r.updated_at else None,
    }


def get_trip_ledger(db: Session, trip: Trip) -> dict:
    entries = (
        db.query(FinancialLedger)
        .filter(FinancialLedger.trip_id == trip.id)
        .order_by(FinancialLedger.created_at.desc())
        .all()
    )
    intents = (
        db.query(PaymentIntent)
        .filter(PaymentIntent.trip_id == trip.id)
        .order_by(PaymentIntent.created_at.desc())
        .all()
    )
    booking_ids = [b.id for b in db.query(Booking).filter(Booking.trip_id == trip.id).all()]
    refunds = (
        db.query(Refund).filter(Refund.booking_id.in_(booking_ids)).all() if booking_ids else []
    )
    invoices = (
        db.query(Invoice)
        .filter(Invoice.trip_id == trip.id)
        .order_by(Invoice.issued_at.desc())
        .all()
    )
    total_charged = sum(e.amount_minor for e in entries if e.entry_type == "charge")
    total_refunds_pending = sum(
        r.amount_minor for r in refunds if r.status in ("ESTIMATED_REFUND", "REFUND_REQUESTED", "REFUND_APPROVED", "REFUND_PROCESSING")
    )
    total_refunds_settled = sum(r.amount_minor for r in refunds if r.status == "REFUND_COMPLETED")

    return {
        "trip_id": trip.id,
        "currency": trip.currency,
        "summary": {
            "total_charged_minor": total_charged,
            "pending_estimated_refunds_minor": total_refunds_pending,
            "settled_refunds_minor": total_refunds_settled,
        },
        "ledger": [
            {
                "id": e.id,
                "entry_type": e.entry_type,
                "direction": e.direction,
                "amount_minor": e.amount_minor,
                "currency": e.currency,
                "reference_table": e.reference_table,
                "reference_id": e.reference_id,
                "notes": e.notes,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in entries
        ],
        "payment_intents": [serialize_payment_intent(i) for i in intents],
        "refunds": [serialize_refund(r) for r in refunds],
        "invoices": [
            {
                "id": inv.id,
                "invoice_number": inv.invoice_number,
                "subtotal_minor": inv.subtotal_minor,
                "tax_minor": inv.tax_minor,
                "total_minor": inv.total_minor,
                "currency": inv.currency,
                "issued_at": inv.issued_at.isoformat() if inv.issued_at else None,
            }
            for inv in invoices
        ],
    }
