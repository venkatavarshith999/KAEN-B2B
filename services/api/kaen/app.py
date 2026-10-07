"""FastAPI layer. Routes only: business rules live in engine/domain; org isolation enforced in every query."""
import asyncio, json, threading
from fastapi.responses import JSONResponse
import os
from fastapi import Cookie, Depends, FastAPI, Header, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, func
from .db import (AuditEvent, Base, ContractRecord, Deal, DealHealthSnapshot, MarketSnapshot, MediatorEvent, ModelInvocation, NegotiationRecord,
                 NegotiationRound, OfferRecord, AgentDecision, GuardrailEvent, Organization, SettlementRecord, Session, User, engine, now)
from .projection import project
from .domain import BuyerPrivate, SellerPrivate
from .engine import Negotiation, approve_settlement, execute_contract, request_changes, run
from .obs import InstrumentedProvider, bus
from .providers import ProviderError, get_provider
from .services import redact
from .security import APPROVE_ROLES, WRITE_ROLES, hash_password, make_token, verify_password, verify_token

app = FastAPI(title="KAEN API")
if os.environ.get('KAEN_AUTO_CREATE_TABLES') == '1':  # dev/test convenience only; production uses `alembic upgrade head`
    Base.metadata.create_all(engine)


class LoginIn(BaseModel):
    email: str
    password: str = Field(min_length=8)


class RegisterIn(LoginIn):
    organization: str = Field(min_length=2, max_length=120)


class BuyerIn(BaseModel):
    target_price: float = Field(gt=0); max_budget: float = Field(gt=0); batna_price: float = Field(gt=0)
    max_delivery_days: int = Field(default=60, gt=0)


class SellerIn(BaseModel):
    ask_price: float = Field(gt=0); min_price: float = Field(gt=0); batna_price: float = Field(gt=0)
    min_quantity: int = Field(default=1, gt=0)


class DealIn(BaseModel):
    buyer: str; seller: str; product: str
    quantity: int = Field(gt=0); delivery_days: int = Field(gt=0); warranty_months: int | None = Field(default=None, ge=0, le=120); max_rounds: int = Field(default=12, ge=2, le=50)
    buyer_config: BuyerIn; seller_config: SellerIn


class DealOut(BaseModel):  # PUBLIC view: private constraints are structurally absent
    id: int; buyer: str; seller: str; product: str; quantity: int; delivery_days: int; status: str; settlement: dict | None
    model_config = {"from_attributes": True}


def user(authorization: str = Header(default=""), kaen_session: str | None = Cookie(default=None)) -> dict:
    try:
        return verify_token(authorization.removeprefix("Bearer ") or kaen_session or "")
    except (PermissionError, RuntimeError):
        raise HTTPException(401, "authentication required")


def need(u: dict, roles: set):
    if u["role"] not in roles:
        raise HTTPException(403, "insufficient role")


def own_deal(db, u, deal_id) -> Deal:
    d = db.scalar(select(Deal).where(Deal.id == deal_id, Deal.org_id == u["org"]))  # org isolation
    if not d:
        raise HTTPException(404, "deal not found")
    return d


def _cookie(response: Response, token: str):
    response.set_cookie("kaen_session", token, httponly=True, samesite="strict", secure=os.environ.get("KAEN_ENV") == "production", max_age=3600, path="/")


@app.post("/api/auth/register")
def register(b: RegisterIn, response: Response):
    with Session() as db:
        if db.scalar(select(User).where(User.email == b.email.lower())):
            raise HTTPException(409, "email already registered")
        org = Organization(name=b.organization); db.add(org); db.flush()
        u = User(org_id=org.id, email=b.email.lower(), password_hash=hash_password(b.password), role="ADMIN")
        db.add(u); db.commit()
        _cookie(response, make_token(u.id, org.id, u.role)); return {"role": u.role}


@app.post("/api/auth/login")
def login(b: LoginIn, response: Response):
    with Session() as db:
        u = db.scalar(select(User).where(User.email == b.email.lower()))
        if not u or not verify_password(b.password, u.password_hash):
            raise HTTPException(401, "invalid email or password")
        _cookie(response, make_token(u.id, u.org_id, u.role)); return {"role": u.role}


@app.post("/api/deals", response_model=DealOut)
def create_deal(b: DealIn, u=Depends(user)):
    need(u, WRITE_ROLES)
    # Infeasible buyer/seller pairs are allowed (No Deal is a valid outcome) but each side must be internally coherent.
    if b.buyer_config.target_price > b.buyer_config.max_budget or b.seller_config.ask_price < b.seller_config.min_price:
        raise HTTPException(422, "target must not exceed budget; ask must not be below minimum price")
    with Session() as db:
        d = Deal(org_id=u["org"], buyer=b.buyer, seller=b.seller, product=b.product, quantity=b.quantity,
                 delivery_days=b.delivery_days, max_rounds=b.max_rounds, warranty_months=b.warranty_months, created_by=u["sub"],
                 buyer_private=b.buyer_config.model_dump(), seller_private=b.seller_config.model_dump())
        db.add(d); db.commit(); return d


@app.get("/api/deals", response_model=list[DealOut])
def list_deals(status: str | None = None, q: str | None = None, u=Depends(user)):
    with Session() as db:
        s = select(Deal).where(Deal.org_id == u["org"]).order_by(Deal.id.desc())
        if status: s = s.where(Deal.status == status)
        if q: s = s.where(Deal.buyer.ilike(f"%{q}%") | Deal.seller.ilike(f"%{q}%") | Deal.product.ilike(f"%{q}%"))
        return db.scalars(s).all()


@app.get("/api/deals/{deal_id}", response_model=DealOut)
def get_deal(deal_id: int, u=Depends(user)):
    with Session() as db:
        return own_deal(db, u, deal_id)


def _emit(deal_id, org_id, entries):
    with Session() as db:
        for e in entries:
            e = dict(e); name = e.pop("event")
            db.add(AuditEvent(deal_id=deal_id, org_id=org_id, event=name, payload=json.loads(json.dumps(e, default=str))))
        db.commit()


def _run_job(deal_id, org_id):
    import time
    pace = float(os.environ.get("KAEN_STREAM_PACE", "0.25"))
    with Session() as db:
        d = db.get(Deal, deal_id)
        n = Negotiation(BuyerPrivate(**d.buyer_private), SellerPrivate(**d.seller_private), d.quantity, d.delivery_days, d.max_rounds, warranty_months=d.warranty_months)
    inv: list = []

    def handle_event(e):
        entry_copy = dict(e)
        name = entry_copy.pop("event")
        with Session() as db:
            db.add(AuditEvent(deal_id=deal_id, org_id=org_id, event=name, payload=json.loads(json.dumps(entry_copy, default=str))))
            db.commit()
        bus.publish(deal_id, e)
        if pace > 0:
            time.sleep(pace)

    try:
        run(n, InstrumentedProvider(get_provider(), inv.append), on_event=handle_event)
        status, settlement = n.status, n.settlement
    except Exception as e:  # never silent: record and fail safe
        n.log("ENGINE_ERROR", error=type(e).__name__); status, settlement = "FAILED", None
        handle_event(n.audit[-1])

    with Session() as db:
        for r in inv:
            db.add(ModelInvocation(org_id=org_id, deal_id=deal_id, request_id=r['request_id'], provider=r['provider'], model=str(r['model']), agent_type=r['agent_type'], latency_ms=r['latency_ms'], success=r['success'], error_type=r['error_type'], tokens=r['tokens']))
        d = db.get(Deal, deal_id); d.status, d.settlement = status, settlement
        _persist(db, d, n.audit, status); _sync_settlement(db, d, None); db.commit()


def _persist(db, d, events, status):
    """Write normalized domain state for a finished run. Called inside the same transaction as the deal status update."""
    from .services import deal_health, market_benchmark, summarize
    p, s = project(events), summarize(events)
    neg = NegotiationRecord(org_id=d.org_id, deal_id=d.id, status=status, outcome=s["outcome"], rounds_used=s["rounds"]); db.add(neg); db.flush()
    k = {"org_id": d.org_id, "negotiation_id": neg.id}
    db.add_all(NegotiationRound(**k, **r) for r in p["rounds"].values())
    db.add_all(OfferRecord(**k, quantity=d.quantity, delivery_days=d.delivery_days, warranty_months=d.warranty_months, **o) for o in p["offers"])
    db.add_all(AgentDecision(**k, **x) for x in p["decisions"])
    db.add_all(GuardrailEvent(**k, **g) for g in p["guardrails"])
    db.add_all(MediatorEvent(**k, **m) for m in p["mediator"])
    h, m = deal_health(s, d.max_rounds), market_benchmark(s)
    db.add(DealHealthSnapshot(org_id=d.org_id, deal_id=d.id, price_alignment=h["price_alignment"], round_efficiency=h["round_efficiency"], current_gap=h["current_gap"],
                              guardrail_blocks=h["guardrail_blocks"], mediator_required=h["mediator_required"]))
    db.add(MarketSnapshot(org_id=d.org_id, deal_id=d.id, label=m["label"], benchmark=m["benchmark"], confidence=m["confidence"], source="; ".join(m["sources"])[:200]))


def _sync_settlement(db, d, who):
    st = d.settlement
    if not st:
        return
    rec = db.scalar(select(SettlementRecord).where(SettlementRecord.deal_id == d.id))
    if not rec:
        rec = SettlementRecord(org_id=d.org_id, deal_id=d.id, price=st["price"], quantity=st["quantity"], delivery_days=st["delivery_days"],
                               payment_terms=st["payment_terms"], warranty_months=st.get("warranty_months"), status=st["contract"]); db.add(rec); db.flush()
    rec.status = st["contract"]
    if st["contract"] in ("APPROVED", "EXECUTED") and who is not None and not rec.approved_by:
        rec.approved_by, rec.approved_at = int(who), now()
    c = db.scalar(select(ContractRecord).where(ContractRecord.deal_id == d.id))
    if not c:
        c = ContractRecord(org_id=d.org_id, deal_id=d.id, settlement_id=rec.id, state=st["contract"]); db.add(c)
    c.state = st["contract"]
    if st["contract"] == "EXECUTED" and who is not None:
        c.executed_by, c.executed_at = int(who), now()


@app.post("/api/deals/{deal_id}/start", status_code=202)
def start(deal_id: int, u=Depends(user)):
    need(u, WRITE_ROLES)
    with Session() as db:
        d = own_deal(db, u, deal_id)
        if d.status != "DRAFT":
            raise HTTPException(409, f"deal is {d.status}, cannot start")
        d.status = "RUNNING"; db.commit()
    threading.Thread(target=_run_job, args=(deal_id, u["org"]), daemon=True).start()
    return {"status": "RUNNING"}


@app.get("/api/negotiations/{deal_id}/events")
async def events(deal_id: int, u=Depends(user)):
    with Session() as db:
        own_deal(db, u, deal_id)

    async def gen():
        last = 0
        while True:
            with Session() as db:
                rows = db.scalars(select(AuditEvent).where(AuditEvent.deal_id == deal_id, AuditEvent.org_id == u["org"], AuditEvent.id > last).order_by(AuditEvent.id)).all()
                status = db.get(Deal, deal_id).status
            for r in rows:
                last = r.id
                yield f"data: {json.dumps(redact({'id': r.id, 'event': r.event, **r.payload}, u['role']))}\n\n"
            if status not in ("RUNNING",) and not rows:
                yield f"data: {json.dumps({'event': 'STREAM_END', 'status': status})}\n\n"; return
            await asyncio.sleep(0.5)
    return StreamingResponse(gen(), media_type="text/event-stream")


def _transition(deal_id, u, fn):
    with Session() as db:
        d = own_deal(db, u, deal_id)
        n = Negotiation(BuyerPrivate(**d.buyer_private), SellerPrivate(**d.seller_private))
        n.status, n.settlement = d.status, dict(d.settlement or {}) or None
        try:
            fn(n, str(u["sub"]))
        except PermissionError as e:
            raise HTTPException(409, str(e))
        d.status, d.settlement = n.status, n.settlement
        _sync_settlement(db, d, u["sub"]); db.commit()
        _emit(deal_id, u["org"], n.audit)
        return d


@app.post("/api/deals/{deal_id}/approve", response_model=DealOut)
def approve(deal_id: int, u=Depends(user)):
    need(u, APPROVE_ROLES); return _transition(deal_id, u, approve_settlement)


@app.post("/api/deals/{deal_id}/contract", response_model=DealOut)
def contract(deal_id: int, u=Depends(user)):
    need(u, APPROVE_ROLES); return _transition(deal_id, u, execute_contract)


@app.get("/api/dashboard")
def dashboard(u=Depends(user)):
    with Session() as db:
        c = lambda *w: db.scalar(select(func.count(Deal.id)).where(Deal.org_id == u["org"], *w))
        blocks = db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.org_id == u["org"], AuditEvent.event == "GUARDRAIL", AuditEvent.payload["verdict"].as_string() == "BLOCK"))
        active = c(Deal.status == "RUNNING")
        awaiting = c(Deal.status == "AWAITING_HUMAN_APPROVAL")
        closed = c(Deal.status.in_(["APPROVED", "EXECUTED"]))
        no_deal = c(Deal.status == "NO_DEAL")
        draft = c(Deal.status == "DRAFT")

        # Calculate actual savings from real closed/settled deals
        deals_settled = db.scalars(select(Deal).where(Deal.org_id == u["org"], Deal.status.in_(["AWAITING_HUMAN_APPROVAL", "APPROVED", "EXECUTED"]))).all()
        savings_list = []
        for dl in deals_settled:
            if dl.settlement and dl.settlement.get("price") and dl.buyer_private and dl.buyer_private.get("max_budget"):
                b = float(dl.buyer_private["max_budget"])
                p = float(dl.settlement["price"])
                if b > 0 and b >= p:
                    savings_list.append(round((b - p) / b * 100, 1))
        avg_savings = round(sum(savings_list) / len(savings_list), 1) if savings_list else None

        # Query recent events for real recent activity feed
        recent_rows = db.scalars(select(AuditEvent).where(AuditEvent.org_id == u["org"]).order_by(AuditEvent.id.desc()).limit(12)).all()
        activity = []
        for ev in recent_rows:
            p = ev.payload or {}
            ts = ev.created_at.strftime("%H:%M:%S") if ev.created_at else ""
            summary = ""
            if ev.event == "OFFER":
                summary = f"{p.get('agent', 'Agent')} AI submitted counteroffer (${p.get('price')})"
            elif ev.event == "GUARDRAIL":
                v = p.get("verdict", "")
                summary = f"Guardrail validation {'passed' if v != 'BLOCK' else 'blocked: ' + str(p.get('rule', ''))}"
            elif ev.event == "CONVERGENCE":
                summary = f"Price gap narrowed to ${p.get('gap')}"
            elif ev.event == "MEDIATOR_ACTIVATED":
                summary = "Mediator Agent activated due to stalemate"
            elif ev.event == "MEDIATOR_PROPOSAL":
                summary = f"Mediator proposed neutral compromise: ${p.get('price')}"
            elif ev.event == "AGREEMENT_REACHED":
                summary = f"Agreement reached at ${p.get('price')}"
            elif ev.event == "NO_DEAL":
                summary = f"Negotiation concluded: No Deal ({p.get('reason', '')})"
            elif ev.event == "SETTLEMENT_APPROVED":
                summary = "Settlement approved by human operator"
            elif ev.event == "CONTRACT_EXECUTED":
                summary = "Contract executed & recorded"
            elif ev.event == "START":
                summary = "Negotiation initialized and started"
            else:
                summary = f"{ev.event} event recorded"
            activity.append({
                "id": ev.id,
                "deal_id": ev.deal_id,
                "event": ev.event,
                "time": ts,
                "agent": p.get("agent") or ev.actor,
                "round": p.get("round"),
                "summary": summary
            })

        mediator_count = db.scalar(select(func.count(func.distinct(AuditEvent.deal_id))).where(AuditEvent.org_id == u["org"], AuditEvent.event == "MEDIATOR_ACTIVATED")) or 0

        return {
            "active": active,
            "awaiting_approval": awaiting,
            "closed": closed,
            "no_deal": no_deal,
            "draft": draft,
            "guardrail_blocks": blocks,
            "avg_savings": avg_savings,
            "savings_deals_count": len(savings_list),
            "pipeline": {
                "created": draft,
                "negotiating": active,
                "mediator": mediator_count,
                "agreement": awaiting + closed,
                "no_deal": no_deal,
            },
            "recent_activity": activity
        }


@app.get("/health/ai")
@app.get("/api/ai/health")
def ai_health():
    try:
        return get_provider().health_check()  # never includes keys
    except ProviderError:
        return {"provider": "unknown", "status": "unavailable"}


from .hardening import harden  # noqa: E402
harden(app)


def _events(deal_id, u, names):
    with Session() as db:
        own_deal(db, u, deal_id)
        rows = db.scalars(select(AuditEvent).where(AuditEvent.deal_id == deal_id, AuditEvent.org_id == u["org"], AuditEvent.event.in_(names)).order_by(AuditEvent.id)).all()
        return [redact({"id": r.id, "event": r.event, **r.payload}, u["role"]) for r in rows]


@app.get("/api/negotiations/{deal_id}/guardrails")
def guardrails(deal_id: int, u=Depends(user)):
    return _events(deal_id, u, ["GUARDRAIL"])


@app.get("/api/negotiations/{deal_id}/mediator")
def mediator(deal_id: int, u=Depends(user)):
    ev = _events(deal_id, u, ["MEDIATOR_ACTIVATED", "MEDIATOR_PROPOSAL"])
    return {"active": bool(ev), "events": ev}


@app.get("/health")
@app.get("/ready")
@app.get("/api/health")
@app.get("/api/ready")
def health():
    from sqlalchemy import text
    try:
        with Session() as db:
            db.execute(text("select 1"))
        return {"status": "ok", "database": "connected"}
    except Exception:
        return JSONResponse({"status": "degraded", "database": "unavailable"}, status_code=503)


from fastapi import Response  # noqa: E402
from .services import analytics as _analytics, deal_health, market_benchmark, summarize, to_csv  # noqa: E402

MEDIATOR_ACTIONS = {"EVALUATE", "DISMISS", "ACCEPT", "COUNTER", "ESCALATE"}


def _summary(deal_id, u):
    return summarize(_events(deal_id, u, ["START", "OFFER", "CONVERGENCE", "GUARDRAIL", "MEDIATOR_ACTIVATED", "MEDIATOR_PROPOSAL", "AGREEMENT_REACHED", "NO_DEAL"]))


@app.get("/api/deals/{deal_id}/health")
def health_of(deal_id: int, u=Depends(user)):
    with Session() as db:
        rounds = own_deal(db, u, deal_id).max_rounds
    return deal_health(_summary(deal_id, u), rounds)


@app.get("/api/deals/{deal_id}/market")
def market_of(deal_id: int, u=Depends(user)):
    return market_benchmark(_summary(deal_id, u))


@app.post("/api/negotiations/{deal_id}/mediator/{action}")
def mediator_action(deal_id: int, action: str, u=Depends(user)):
    need(u, WRITE_ROLES)
    if action.upper() not in MEDIATOR_ACTIONS:
        raise HTTPException(422, "unknown mediator action")
    if not _events(deal_id, u, ["MEDIATOR_ACTIVATED"]):
        raise HTTPException(409, "mediator has not been activated for this deal")
    with Session() as db:
        neg = db.scalar(select(NegotiationRecord).where(NegotiationRecord.deal_id == deal_id, NegotiationRecord.org_id == u["org"]))
        if neg:
            db.add(MediatorEvent(org_id=u["org"], negotiation_id=neg.id, kind="MEDIATOR_ACTION", action=action.upper(), actor=str(u["sub"])))
        db.add(AuditEvent(deal_id=deal_id, org_id=u["org"], event="MEDIATOR_ACTION", payload={"action": action.upper()}, actor=str(u["sub"]))); db.commit()
    return {"recorded": action.upper(), "note": "recorded in audit log; ACCEPT/COUNTER do not alter a settled outcome"}


def _rows(u):
    with Session() as db:
        deals = db.scalars(select(Deal).where(Deal.org_id == u["org"]).order_by(Deal.id.desc())).all()
        evs = db.scalars(select(AuditEvent).where(AuditEvent.org_id == u["org"]).order_by(AuditEvent.id)).all()
    by: dict = {}
    for e in evs:
        by.setdefault(e.deal_id, []).append({"event": e.event, **e.payload})
    return [{"id": d.id, "status": d.status, "settlement": d.settlement, "buyer": d.buyer, "seller": d.seller, "product": d.product, "summary": summarize(by.get(d.id, []))} for d in deals]


@app.get("/api/analytics")
def analytics_route(u=Depends(user)):
    return _analytics(_rows(u))


@app.get("/api/history")
def history(status: str | None = None, q: str = "", page: int = 1, size: int = 20, fmt: str = "json", u=Depends(user)):
    a = _analytics([r for r in _rows(u) if (not status or r["status"] == status) and (q.lower() in f"kaen-{r['id']} {r['buyer']} {r['seller']} {r['product']}".lower())])["per_deal"]
    if fmt == "csv":
        return Response(to_csv(a), media_type="text/csv")
    return {"total": len(a), "page": page, "items": a[(page - 1) * size: page * size]}



@app.post("/api/auth/logout")
def logout(response: Response):
    response.delete_cookie("kaen_session", path="/"); return {"ok": True}


@app.get("/api/auth/session")
def session(u=Depends(user)):
    return {"user_id": u["sub"], "org_id": u["org"], "role": u["role"]}


@app.post("/api/deals/{deal_id}/request-changes", response_model=DealOut)
def req_changes(deal_id: int, note: str = "", u=Depends(user)):
    need(u, APPROVE_ROLES); return _transition(deal_id, u, lambda n, who: request_changes(n, who, note))


@app.get("/api/deals/{deal_id}/invocations")
def invocations(deal_id: int, u=Depends(user)):
    with Session() as db:
        own_deal(db, u, deal_id)
        rows = db.scalars(select(ModelInvocation).where(ModelInvocation.deal_id == deal_id, ModelInvocation.org_id == u["org"]).order_by(ModelInvocation.id)).all()
        return [{"request_id": r.request_id, "provider": r.provider, "model": r.model, "agent_type": r.agent_type, "latency_ms": r.latency_ms, "success": r.success, "error_type": r.error_type, "tokens": r.tokens} for r in rows]
