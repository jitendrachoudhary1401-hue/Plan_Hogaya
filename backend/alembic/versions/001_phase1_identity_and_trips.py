"""Phase 1: identity, organizations, roles, base trips, and audit logs."""
from alembic import op
from app.core.database import Base
import app.modules.identity.models  # noqa: F401
import app.modules.operations.models  # noqa: F401
import app.modules.trips.models  # noqa: F401

revision = "001_phase1"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(bind=op.get_bind())
