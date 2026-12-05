"""Phases 2-7: itinerary DAG, providers, bookings, finance, recovery, and operations."""
from alembic import op
from app.core.database import Base
import app.modules.bookings.models  # noqa: F401
import app.modules.finance.models  # noqa: F401
import app.modules.identity.models  # noqa: F401
import app.modules.operations.models  # noqa: F401
import app.modules.providers.models  # noqa: F401
import app.modules.recovery.models  # noqa: F401
import app.modules.trips.models  # noqa: F401

revision = "002_phases2_to_7"
down_revision = "001_phase1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    # Only drop tables added in Phases 2-7 on downgrade
    for name in (
        "support_tickets",
        "notifications",
        "recovery_executions",
        "recovery_approvals",
        "recovery_actions",
        "recovery_plans",
        "impact_assessments",
        "disruptions",
        "invoices",
        "financial_ledger",
        "refunds",
        "payments",
        "payment_intents",
        "policy_versions",
        "policy_rules",
        "activity_details",
        "bus_details",
        "hotel_details",
        "cab_details",
        "train_details",
        "flight_details",
        "bookings",
        "provider_requests",
        "provider_events",
        "provider_capabilities",
        "providers",
        "itinerary_revision_items",
        "itinerary_revisions",
        "booking_dependencies",
        "itinerary_items",
    ):
        op.execute(f"DROP TABLE IF EXISTS {name} CASCADE")
