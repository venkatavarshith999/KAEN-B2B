import os
from datetime import datetime, timezone
from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, Integer, String, Float, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

now = lambda: datetime.now(timezone.utc)


class Base(DeclarativeBase): pass


class Organization(Base):
    __tablename__ = "organizations"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    org_id: Mapped[int] = mapped_column(ForeignKey("organizations.id"), index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(32))
    __table_args__ = (CheckConstraint("role in ('ADMIN','PROCUREMENT_MANAGER','BUYER_OPERATOR','VIEWER')"),)


class Deal(Base):
    __tablename__ = "deals"
    id: Mapped[int] = mapped_column(primary_key=True)
    org_id: Mapped[int] = mapped_column(ForeignKey("organizations.id"), index=True)
    buyer: Mapped[str] = mapped_column(String(120))
    seller: Mapped[str] = mapped_column(String(120))
    product: Mapped[str] = mapped_column(String(200))
    quantity: Mapped[int] = mapped_column(Integer)
    delivery_days: Mapped[int] = mapped_column(Integer)
    max_rounds: Mapped[int] = mapped_column(Integer, default=12)
    warranty_months: Mapped[int | None] = mapped_column(Integer, nullable=True)
    buyer_private: Mapped[dict] = mapped_column(JSON)   # never serialized to API responses
    seller_private: Mapped[dict] = mapped_column(JSON)  # never serialized to API responses
    status: Mapped[str] = mapped_column(String(32), default="DRAFT", index=True)
    settlement: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    events = relationship("AuditEvent", back_populates="deal")
    __table_args__ = (CheckConstraint("quantity > 0"), CheckConstraint("delivery_days > 0"))


class AuditEvent(Base):
    """Append-only from the application layer (no update/delete code paths exist)."""
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id"), index=True)
    org_id: Mapped[int] = mapped_column(Integer, index=True)
    event: Mapped[str] = mapped_column(String(64))
    payload: Mapped[dict] = mapped_column(JSON)
    actor: Mapped[str] = mapped_column(String(64), default="SYSTEM")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    deal = relationship("Deal", back_populates="events")


class ModelInvocation(Base):
    __tablename__ = "model_invocations"
    id: Mapped[int] = mapped_column(primary_key=True)
    org_id: Mapped[int] = mapped_column(Integer, index=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id"), index=True)
    request_id: Mapped[str] = mapped_column(String(64), unique=True)
    provider: Mapped[str] = mapped_column(String(32))
    model: Mapped[str] = mapped_column(String(200))
    agent_type: Mapped[str] = mapped_column(String(32))
    latency_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    success: Mapped[bool]
    error_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    tokens: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


engine = create_engine(os.environ.get("DATABASE_URL") or "sqlite:///kaen_dev.db", pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)


from sqlalchemy import Boolean, Column, UniqueConstraint  # noqa: E402
_ts = lambda: Column(DateTime(timezone=True), default=now, nullable=False)
_upd = lambda: Column(DateTime(timezone=True), default=now, onupdate=now, nullable=False)
_org = lambda: Column(Integer, nullable=False, index=True)
_neg = lambda: Column(ForeignKey("negotiations.id"), nullable=False, index=True)
_deal = lambda **k: Column(ForeignKey("deals.id"), nullable=False, index=True, **k)


class NegotiationRecord(Base):
    __tablename__ = "negotiations"
    id = Column(Integer, primary_key=True); org_id = _org(); deal_id = _deal(unique=True)
    status = Column(String(32), nullable=False, index=True); outcome = Column(String(32)); rounds_used = Column(Integer, default=0)
    started_at = Column(DateTime(timezone=True)); ended_at = Column(DateTime(timezone=True)); created_at = _ts(); updated_at = _upd()


class NegotiationRound(Base):
    __tablename__ = "negotiation_rounds"
    id = Column(Integer, primary_key=True); org_id = _org(); negotiation_id = _neg(); round_no = Column(Integer, nullable=False)
    price_gap = Column(Float); created_at = _ts()
    __table_args__ = (UniqueConstraint("negotiation_id", "round_no"),)


class OfferRecord(Base):
    __tablename__ = "offers"
    id = Column(Integer, primary_key=True); org_id = _org(); negotiation_id = _neg(); round_no = Column(Integer, nullable=False)
    agent = Column(String(16), nullable=False); action = Column(String(16), nullable=False); price = Column(Float, nullable=False)
    quantity = Column(Integer); delivery_days = Column(Integer); payment_terms = Column(String(16)); warranty_months = Column(Integer); created_at = _ts()


class AgentDecision(Base):
    __tablename__ = "agent_decisions"
    id = Column(Integer, primary_key=True); org_id = _org(); negotiation_id = _neg(); round_no = Column(Integer, nullable=False)
    agent = Column(String(16), nullable=False); action = Column(String(16), nullable=False); reason_code = Column(String(64))
    invocation_id = Column(ForeignKey("model_invocations.id")); created_at = _ts()


class GuardrailEvent(Base):
    __tablename__ = "guardrail_events"
    id = Column(Integer, primary_key=True); org_id = _org(); negotiation_id = _neg(); round_no = Column(Integer)
    agent = Column(String(16)); rule = Column(String(80), nullable=False); verdict = Column(String(16), nullable=False, index=True)
    proposed_price = Column(Float); created_at = _ts()


class MediatorEvent(Base):
    __tablename__ = "mediator_events"
    id = Column(Integer, primary_key=True); org_id = _org(); negotiation_id = _neg(); round_no = Column(Integer)
    kind = Column(String(24), nullable=False); action = Column(String(16)); proposed_price = Column(Float); actor = Column(String(64)); created_at = _ts()


class MarketSnapshot(Base):
    __tablename__ = "market_snapshots"
    id = Column(Integer, primary_key=True); org_id = _org(); deal_id = _deal()
    label = Column(String(40), nullable=False); benchmark = Column(Float); confidence = Column(Float); source = Column(String(200)); created_at = _ts()


class DealHealthSnapshot(Base):
    __tablename__ = "deal_health_snapshots"
    id = Column(Integer, primary_key=True); org_id = _org(); deal_id = _deal()
    price_alignment = Column(Float); round_efficiency = Column(Float); current_gap = Column(Float)
    guardrail_blocks = Column(Integer, default=0); mediator_required = Column(Boolean, default=False); created_at = _ts()


class SettlementRecord(Base):
    __tablename__ = "settlements"
    id = Column(Integer, primary_key=True); org_id = _org(); deal_id = _deal(unique=True)
    price = Column(Float, nullable=False); quantity = Column(Integer, nullable=False); delivery_days = Column(Integer); payment_terms = Column(String(16))
    warranty_months = Column(Integer); status = Column(String(24), nullable=False, index=True)
    approved_by = Column(ForeignKey("users.id")); approved_at = Column(DateTime(timezone=True)); created_at = _ts(); updated_at = _upd()


class ContractRecord(Base):
    __tablename__ = "contracts"
    id = Column(Integer, primary_key=True); org_id = _org(); deal_id = _deal(unique=True); settlement_id = Column(ForeignKey("settlements.id"), nullable=False)
    state = Column(String(24), nullable=False, index=True); executed_by = Column(ForeignKey("users.id")); executed_at = Column(DateTime(timezone=True)); created_at = _ts(); updated_at = _upd()
