"""initial schema (organizations, users, deals, audit_events, model_invocations)"""
revision, down_revision = "0001", None
from alembic import op
import sqlalchemy as sa

TS = lambda: sa.Column("created_at", sa.DateTime(timezone=True), nullable=False)


def upgrade():
    op.create_table("organizations", sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(120), nullable=False, unique=True))
    op.create_table("users", sa.Column("id", sa.Integer, primary_key=True), sa.Column("org_id", sa.Integer, sa.ForeignKey("organizations.id"), nullable=False),
                    sa.Column("email", sa.String(255), nullable=False, unique=True), sa.Column("password_hash", sa.String(200), nullable=False),
                    sa.Column("role", sa.String(32), nullable=False),
                    sa.CheckConstraint("role in ('ADMIN','PROCUREMENT_MANAGER','BUYER_OPERATOR','VIEWER')"))
    op.create_index("ix_users_org_id", "users", ["org_id"]); op.create_index("ix_users_email", "users", ["email"])
    op.create_table("deals", sa.Column("id", sa.Integer, primary_key=True), sa.Column("org_id", sa.Integer, sa.ForeignKey("organizations.id"), nullable=False),
                    sa.Column("buyer", sa.String(120), nullable=False), sa.Column("seller", sa.String(120), nullable=False), sa.Column("product", sa.String(200), nullable=False),
                    sa.Column("quantity", sa.Integer, nullable=False), sa.Column("delivery_days", sa.Integer, nullable=False), sa.Column("max_rounds", sa.Integer, nullable=False),
                    sa.Column("warranty_months", sa.Integer), sa.Column("buyer_private", sa.JSON, nullable=False), sa.Column("seller_private", sa.JSON, nullable=False),
                    sa.Column("status", sa.String(32), nullable=False), sa.Column("settlement", sa.JSON), sa.Column("created_by", sa.Integer, sa.ForeignKey("users.id"), nullable=False), TS(),
                    sa.CheckConstraint("quantity > 0"), sa.CheckConstraint("delivery_days > 0"))
    op.create_index("ix_deals_org_id", "deals", ["org_id"]); op.create_index("ix_deals_status", "deals", ["status"])
    op.create_table("audit_events", sa.Column("id", sa.Integer, primary_key=True), sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), nullable=False),
                    sa.Column("org_id", sa.Integer, nullable=False), sa.Column("event", sa.String(64), nullable=False), sa.Column("payload", sa.JSON, nullable=False),
                    sa.Column("actor", sa.String(64), nullable=False), TS())
    op.create_index("ix_audit_events_deal_id", "audit_events", ["deal_id"]); op.create_index("ix_audit_events_org_id", "audit_events", ["org_id"])
    op.create_table("model_invocations", sa.Column("id", sa.Integer, primary_key=True), sa.Column("org_id", sa.Integer, nullable=False),
                    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id"), nullable=False), sa.Column("request_id", sa.String(64), nullable=False, unique=True),
                    sa.Column("provider", sa.String(32), nullable=False), sa.Column("model", sa.String(200), nullable=False), sa.Column("agent_type", sa.String(32), nullable=False),
                    sa.Column("latency_ms", sa.Float), sa.Column("success", sa.Boolean, nullable=False), sa.Column("error_type", sa.String(64)), sa.Column("tokens", sa.JSON), TS())
    op.create_index("ix_model_invocations_org_id", "model_invocations", ["org_id"]); op.create_index("ix_model_invocations_deal_id", "model_invocations", ["deal_id"])


def downgrade():
    for t in ("model_invocations", "audit_events", "deals", "users", "organizations"):
        op.drop_table(t)
