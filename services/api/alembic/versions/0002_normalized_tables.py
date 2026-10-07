"""normalized domain tables (explicit column definitions; do not edit after release, add a new revision)"""
revision, down_revision = "0002", "0001"
from alembic import op
import sqlalchemy as sa

I, F, S, DT = sa.Integer, sa.Float, sa.String, sa.DateTime(timezone=True)
pk = lambda: sa.Column("id", I, primary_key=True)
org = lambda: sa.Column("org_id", I, nullable=False, index=True)
neg = lambda: sa.Column("negotiation_id", I, sa.ForeignKey("negotiations.id"), nullable=False, index=True)
deal = lambda **k: sa.Column("deal_id", I, sa.ForeignKey("deals.id"), nullable=False, index=True, **k)
cr = lambda: sa.Column("created_at", DT, nullable=False)
up = lambda: sa.Column("updated_at", DT, nullable=False)


def upgrade():
    op.create_table("negotiations", pk(), org(), deal(unique=True), sa.Column("status", S(32), nullable=False, index=True), sa.Column("outcome", S(32)),
                    sa.Column("rounds_used", I), sa.Column("started_at", DT), sa.Column("ended_at", DT), cr(), up())
    op.create_table("negotiation_rounds", pk(), org(), neg(), sa.Column("round_no", I, nullable=False), sa.Column("price_gap", F), cr(), sa.UniqueConstraint("negotiation_id", "round_no"))
    op.create_table("offers", pk(), org(), neg(), sa.Column("round_no", I, nullable=False), sa.Column("agent", S(16), nullable=False), sa.Column("action", S(16), nullable=False),
                    sa.Column("price", F, nullable=False), sa.Column("quantity", I), sa.Column("delivery_days", I), sa.Column("payment_terms", S(16)), sa.Column("warranty_months", I), cr())
    op.create_table("agent_decisions", pk(), org(), neg(), sa.Column("round_no", I, nullable=False), sa.Column("agent", S(16), nullable=False), sa.Column("action", S(16), nullable=False),
                    sa.Column("reason_code", S(64)), sa.Column("invocation_id", I, sa.ForeignKey("model_invocations.id")), cr())
    op.create_table("guardrail_events", pk(), org(), neg(), sa.Column("round_no", I), sa.Column("agent", S(16)), sa.Column("rule", S(80), nullable=False),
                    sa.Column("verdict", S(16), nullable=False, index=True), sa.Column("proposed_price", F), cr())
    op.create_table("mediator_events", pk(), org(), neg(), sa.Column("round_no", I), sa.Column("kind", S(24), nullable=False), sa.Column("action", S(16)),
                    sa.Column("proposed_price", F), sa.Column("actor", S(64)), cr())
    op.create_table("market_snapshots", pk(), org(), deal(), sa.Column("label", S(40), nullable=False), sa.Column("benchmark", F), sa.Column("confidence", F), sa.Column("source", S(200)), cr())
    op.create_table("deal_health_snapshots", pk(), org(), deal(), sa.Column("price_alignment", F), sa.Column("round_efficiency", F), sa.Column("current_gap", F),
                    sa.Column("guardrail_blocks", I), sa.Column("mediator_required", sa.Boolean), cr())
    op.create_table("settlements", pk(), org(), deal(unique=True), sa.Column("price", F, nullable=False), sa.Column("quantity", I, nullable=False), sa.Column("delivery_days", I),
                    sa.Column("payment_terms", S(16)), sa.Column("warranty_months", I), sa.Column("status", S(24), nullable=False, index=True),
                    sa.Column("approved_by", I, sa.ForeignKey("users.id")), sa.Column("approved_at", DT), cr(), up())
    op.create_table("contracts", pk(), org(), deal(unique=True), sa.Column("settlement_id", I, sa.ForeignKey("settlements.id"), nullable=False),
                    sa.Column("state", S(24), nullable=False, index=True), sa.Column("executed_by", I, sa.ForeignKey("users.id")), sa.Column("executed_at", DT), cr(), up())


def downgrade():
    for t in ("contracts", "settlements", "deal_health_snapshots", "market_snapshots", "mediator_events", "guardrail_events", "agent_decisions", "offers", "negotiation_rounds", "negotiations"):
        op.drop_table(t)
