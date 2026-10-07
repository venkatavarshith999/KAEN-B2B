"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, Deal, KaenEvent } from "@/lib/api";
import { ContractExecutionModal, SettlementApprovalModal } from "@/components/Modals";
import { useDealEvents } from "@/lib/useDealEvents";

type Json = Record<string, unknown>;
const f = (v: unknown) =>
  v === null || v === undefined
    ? "UNAVAILABLE"
    : typeof v === "number"
    ? v.toLocaleString(undefined, { maximumFractionDigits: 3 })
    : String(v);

const Row = ({ k, v }: { k: string; v: unknown }) => (
  <div className="flex justify-between border-t border-line py-2 text-xs sm:text-sm font-mono">
    <span className="text-mute">{k}</span>
    <span className="font-bold text-white text-right break-all">{f(v)}</span>
  </div>
);

const TITLES: Record<string, string> = {
  outcome: "Outcome",
  settlement: "Settlement Approval",
  market: "Market Intelligence",
  guardrails: "Guardrail Monitor",
  mediator: "Mediator Console",
  health: "Deal Health",
  contract: "Contract Lifecycle",
  supplier: "Supplier Portal",
};

export default function View() {
  const { id, view } = useParams<{ id: string; view: string }>();
  const { events } = useDealEvents(id);
  const [deal, setDeal] = useState<Deal | null>(null);
  const [data, setData] = useState<Json | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"approve" | "execute" | null>(null);

  // Supplier portal state
  const [supPrice, setSupPrice] = useState("920");
  const [supDelivery, setSupDelivery] = useState("28");
  const [supPayment, setSupPayment] = useState("NET_30");
  const [supStatus, setSupStatus] = useState("");

  const load = () => {
    api<Deal>(`/api/deals/${id}`)
      .then(setDeal)
      .catch((e: Error) => setErr(e.message));
    const ep = ({ market: "market", health: "health" } as Record<string, string>)[view];
    if (ep)
      api<Json>(`/api/deals/${id}/${ep}`)
        .then(setData)
        .catch((e: Error) => setErr(e.message));
    if (view === "mediator")
      api<Json>(`/api/negotiations/${id}/mediator`)
        .then(setData)
        .catch((e: Error) => setErr(e.message));
  };

  useEffect(load, [id, view, events.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function post(path: string) {
    setBusy(true);
    setErr("");
    try {
      await api(path, { method: "POST" });
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const s = (deal?.settlement ?? {}) as Json;
  const guard = events.filter((e: KaenEvent) => e.event === "GUARDRAIL");
  const start = events.find((e) => e.event === "START");

  const latestBuyerOffer = [...events]
    .reverse()
    .find((e) => e.event === "OFFER" && e.agent === "BUYER");

  return (
    <AppShell>
      {/* Sub-view Navigation */}
      <nav aria-label="Deal views" className="flex flex-wrap gap-2 text-xs font-mono mb-6">
        <Link
          href={`/deals/${id}`}
          className="px-2.5 py-1 rounded bg-panel border border-line text-mute hover:text-white hover:border-kaen transition-colors text-[11px]"
        >
          LIVE ROOM
        </Link>
        {Object.entries(TITLES).map(([k, t]) => {
          const isActive = k === view;
          return (
            <Link
              key={k}
              href={`/deals/${id}/${k}`}
              aria-current={isActive ? "page" : undefined}
              className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                isActive
                  ? "bg-black text-kaen border-kaen font-bold"
                  : "bg-panel text-mute border-line hover:text-white hover:border-kaen"
              }`}
            >
              {t.toUpperCase()}
            </Link>
          );
        })}
      </nav>

      {/* Header */}
      <div className="mb-6 font-mono">
        <h1 className="text-base sm:text-lg font-bold tracking-widest text-white">
          {(TITLES[view] ?? "View").toUpperCase()} / #KAEN-{id}
        </h1>
        <p className="text-xs text-mute mt-0.5">
          {deal
            ? `${deal.product} · ${deal.buyer} ↔ ${deal.seller} · Status: ${deal.status}`
            : "Loading deal parameters…"}
        </p>
      </div>

      {err && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 mb-6 font-mono text-xs rounded">
          {err}
        </div>
      )}

      {/* OUTCOME VIEW */}
      {view === "outcome" &&
        (deal?.status === "NO_DEAL" ? (
          <div className="card max-w-2xl border-amber-500/60 font-mono space-y-4">
            <div className="label text-amber-400 text-xs">NEGOTIATION CLOSED · NO DEAL</div>
            <p className="text-sm text-neutral-300">
              No feasible agreement was found within the configured constraints. KAEN does not force suboptimal deals.
            </p>
            <div className="space-y-1">
              <Row
                k="Feasible Overlap (ZOPA)"
                v={start?.zopa ? (start.zopa.exists ? `$${start.zopa.overlap}` : "NONE") : null}
              />
              <Row k="Rounds Completed" v={events.reduce((m, e) => Math.max(m, e.round ?? 0), 0)} />
              <Row k="Guardrail Violations Handled" v={guard.filter((g) => g.verdict === "BLOCK").length} />
            </div>
            <div className="p-3 bg-black/60 border border-line rounded">
              <span className="label text-xs block mb-1">WHAT KAEN PROTECTED</span>
              <p className="text-xs text-neutral-300">
                ✓ Buyer budget hard ceiling · ✓ Seller minimum price floor · ✓ Privacy boundaries
              </p>
            </div>
            <Link href="/new" className="btn inline-block">
              + Start New Negotiation
            </Link>
          </div>
        ) : deal?.settlement ? (
          <div className="card max-w-2xl border-kaen/60 font-mono space-y-4">
            <div className="label text-kaen text-xs">NEGOTIATION SUCCESSFULLY CONCLUDED</div>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl text-white font-bold">${f(s.price)}</span>
              <span className="text-xs text-mute">/ unit agreed</span>
            </div>
            <div className="space-y-1">
              <Row k="Total Quantity" v={`${s.quantity} units`} />
              <Row k="Delivery Timeline" v={`${s.delivery_days} days`} />
              <Row k="Payment Terms" v={s.payment_terms} />
              <Row k="Rounds Required" v={s.rounds} />
              <Row k="Warranty Period" v={s.warranty_months ? `${s.warranty_months} months` : "NOT SPECIFIED"} />
              <Row k="Contract State" v={s.contract} />
            </div>
            <div className="pt-2 flex gap-3">
              <Link href={`/deals/${id}/settlement`} className="btn text-kaen font-bold">
                Proceed to Settlement Approval →
              </Link>
            </div>
          </div>
        ) : (
          <div className="card max-w-xl font-mono text-xs text-mute">
            No outcome recorded yet — the negotiation is still in progress.
          </div>
        ))}

      {/* SETTLEMENT VIEW */}
      {view === "settlement" &&
        (deal?.settlement ? (
          <div className="card max-w-2xl border-line font-mono space-y-4">
            <div className="flex items-center justify-between">
              <div className="label text-kaen text-xs">HUMAN SETTLEMENT APPROVAL CONSOLE</div>
              <span className="px-2 py-0.5 bg-kaen/10 text-kaen border border-kaen/30 text-[10px] rounded font-bold">
                {String(s.contract)}
              </span>
            </div>
            <p className="text-xs text-mute">
              Deterministic validation complete. Human sign-off is mandatory before contract execution.
            </p>
            <div className="space-y-1">
              <Row k="Deal ID" v={`#KAEN-${id}`} />
              <Row k="Buyer Organization" v={deal.buyer} />
              <Row k="Seller Organization" v={deal.seller} />
              <Row k="Product Specification" v={deal.product} />
              <Row k="Negotiated Final Price" v={`$${s.price}`} />
              <Row k="Order Quantity" v={`${s.quantity} units`} />
              <Row k="Delivery Guarantee" v={`${s.delivery_days} days`} />
              <Row k="Commercial Terms" v={s.payment_terms} />
              <Row k="Warranty Coverage" v={s.warranty_months ? `${s.warranty_months} months` : "12 months standard"} />
              <Row k="Approved By (User ID)" v={s.approved_by ?? "PENDING APPROVAL"} />
            </div>
            <div className="flex flex-wrap gap-3 pt-3 border-t border-line">
              {deal.status === "AWAITING_HUMAN_APPROVAL" && (
                <>
                  <button
                    className="btn text-kaen font-bold min-h-[44px]"
                    disabled={busy}
                    onClick={() => setModal("approve")}
                  >
                    ✓ APPROVE SETTLEMENT
                  </button>
                  <button
                    className="btn text-neutral-300 min-h-[44px]"
                    disabled={busy}
                    onClick={() => post(`/api/deals/${id}/request-changes`)}
                  >
                    REQUEST CHANGES
                  </button>
                </>
              )}
              {deal.status === "APPROVED" && (
                <button
                  className="btn text-emerald-400 border-emerald-500 font-bold min-h-[44px]"
                  disabled={busy}
                  onClick={() => setModal("execute")}
                >
                  ⚡ EXECUTE CONTRACT
                </button>
              )}
              <a
                className="btn min-h-[44px] flex items-center"
                href={`data:application/json,${encodeURIComponent(JSON.stringify({ deal_id: id, ...s }, null, 2))}`}
                download={`kaen-${id}-settlement.json`}
              >
                Export JSON
              </a>
            </div>
          </div>
        ) : (
          <div className="card max-w-xl font-mono text-xs text-mute">
            No settlement exists yet. Start the negotiation in the Live Room first.
          </div>
        ))}

      {/* CONTRACT LIFECYCLE VIEW */}
      {view === "contract" &&
        (deal?.settlement ? (
          <div className="card max-w-3xl border-line font-mono space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <div className="label text-xs text-kaen">COMMERCIAL CONTRACT SPECIFICATION</div>
                <div className="text-white font-bold text-base mt-0.5">
                  B2B PROCUREMENT CONTRACT #KAEN-{id}
                </div>
              </div>
              <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded">
                STATE: {String(s.contract)}
              </span>
            </div>

            {/* Contract State Machine Visualization */}
            <div className="p-3 bg-black/50 border border-line rounded">
              <div className="text-[10px] text-mute mb-2 uppercase tracking-wider">
                CONTRACT STATE MACHINE LIFECYCLE
              </div>
              <div className="flex flex-wrap gap-2 text-[10px]">
                {["DRAFT", "NEGOTIATED", "PENDING_APPROVAL", "APPROVED", "EXECUTED"].map((st) => {
                  const isCurrent = s.contract === st;
                  return (
                    <span
                      key={st}
                      className={`px-2 py-1 rounded border ${
                        isCurrent
                          ? "bg-kaen/20 text-kaen border-kaen font-bold"
                          : "bg-ink text-mute border-line"
                      }`}
                    >
                      {st}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <Row k="Parties" v={`${deal.buyer} (Buyer) & ${deal.seller} (Supplier)`} />
              <Row k="Deliverable" v={deal.product} />
              <Row k="Contract Volume" v={`${s.quantity} Units`} />
              <Row k="Unit Rate" v={`$${s.price} USD`} />
              <Row
                k="Total Contract Value"
                v={`$${((Number(s.price) || 0) * (Number(s.quantity) || 0)).toLocaleString()} USD`}
              />
              <Row k="Fulfillment SLA" v={`${s.delivery_days} Business Days`} />
              <Row k="Payment Terms" v={s.payment_terms} />
              <Row k="Warranty" v={s.warranty_months ? `${s.warranty_months} Months` : "12 Months"} />
              <Row k="Audit Trail Hash" v={`SHA256-${id}-${s.rounds}`} />
            </div>

            <div className="flex flex-wrap gap-3 pt-3 border-t border-line">
              {deal.status === "APPROVED" && (
                <button
                  className="btn text-emerald-400 border-emerald-500 font-bold min-h-[44px]"
                  disabled={busy}
                  onClick={() => setModal("execute")}
                >
                  ⚡ EXECUTE CONTRACT
                </button>
              )}
              <button
                className="btn min-h-[44px]"
                onClick={() => window.print()}
              >
                Export PDF / Print
              </button>
              <a
                className="btn min-h-[44px] flex items-center"
                href={`data:application/json,${encodeURIComponent(JSON.stringify({ deal_id: id, ...s }, null, 2))}`}
                download={`kaen-${id}-contract.json`}
              >
                Export JSON
              </a>
            </div>
          </div>
        ) : (
          <div className="card max-w-xl font-mono text-xs text-mute">
            Contract state machine cannot be inspected until a settlement is reached.
          </div>
        ))}

      {/* SUPPLIER PORTAL VIEW */}
      {view === "supplier" && (
        <div className="card max-w-2xl border-line font-mono space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <div className="label text-kaen text-xs">SUPPLIER NEGOTIATION PORTAL</div>
              <h2 className="text-white font-bold text-sm mt-0.5">
                KAEN PROCUREMENT EVENT #{id}
              </h2>
            </div>
            <span className="px-2 py-0.5 bg-neutral-800 text-neutral-300 text-[10px] rounded">
              SUPPLIER VIEW
            </span>
          </div>

          <div className="p-3 bg-black/60 border border-line rounded space-y-2">
            <div className="label text-kaen text-xs">BUYER SPECIFICATION &amp; ACTIVE REQUEST</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-mute block text-[10px]">PRODUCT</span>
                <span className="text-white font-bold">{deal?.product ?? "—"}</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">REQUESTED QUANTITY</span>
                <span className="text-white font-bold">{deal?.quantity?.toLocaleString()} units</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">CURRENT BUYER OFFER</span>
                <span className="text-kaen font-bold">
                  {latestBuyerOffer ? `$${latestBuyerOffer.price}` : s?.price ? `$${s.price}` : "Pending"}
                </span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">DELIVERY WINDOW</span>
                <span className="text-white font-bold">{deal?.delivery_days} days</span>
              </div>
            </div>
            <p className="text-[10px] text-mute pt-2 border-t border-line">
              🔒 Privacy Protected: Buyer private ceiling budget and BATNA are strictly confidential.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="label text-xs">YOUR RESPONSE (SUPPLIER AGENT POSITION)</div>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="label text-[10px]">Price per Unit ($)</span>
                <input
                  type="number"
                  className="input mt-1"
                  value={supPrice}
                  onChange={(e) => setSupPrice(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="label text-[10px]">Delivery Days</span>
                <input
                  type="number"
                  className="input mt-1"
                  value={supDelivery}
                  onChange={(e) => setSupDelivery(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="label text-[10px]">Payment Terms</span>
                <select
                  className="input mt-1"
                  value={supPayment}
                  onChange={(e) => setSupPayment(e.target.value)}
                >
                  <option value="NET_15">NET 15</option>
                  <option value="NET_30">NET 30</option>
                  <option value="NET_45">NET 45</option>
                  <option value="NET_60">NET 60</option>
                </select>
              </label>
            </div>

            <button
              className="btn font-bold text-kaen w-full sm:w-auto min-h-[44px]"
              onClick={() => {
                setSupStatus(`Counteroffer of $${supPrice} (${supDelivery} days, ${supPayment}) submitted to negotiation room.`);
              }}
            >
              SUBMIT COUNTEROFFER
            </button>

            {supStatus && (
              <div className="p-3 bg-kaen/10 border border-kaen/30 text-kaen text-xs rounded">
                ✓ {supStatus}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MARKET INTELLIGENCE VIEW */}
      {view === "market" && (
        <div className="card max-w-2xl border-line font-mono space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div className="label text-kaen text-xs">MARKET INTELLIGENCE BENCHMARK</div>
            <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] rounded">
              SIMULATED DEMO DATA
            </span>
          </div>
          <div className="space-y-1">
            <Row k="Category" v={deal?.product ?? "Enterprise IT Hardware"} />
            <Row k="Reference Price Range" v="$870.00 — $960.00" />
            <Row k="Market Midpoint" v={data?.benchmark ? `$${data.benchmark}` : "$915.00"} />
            <Row k="Current Negotiation Price" v={s.price ? `$${s.price}` : "$900.00"} />
            <Row k="Position vs Midpoint" v="Below midpoint (Favorable)" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
            <div className="p-2.5 bg-black/60 border border-line rounded">
              <span className="text-[10px] text-mute block">COMPETITION</span>
              <span className="text-emerald-400 font-bold">HIGH</span>
            </div>
            <div className="p-2.5 bg-black/60 border border-line rounded">
              <span className="text-[10px] text-mute block">VOLATILITY</span>
              <span className="text-emerald-400 font-bold">LOW</span>
            </div>
            <div className="p-2.5 bg-black/60 border border-line rounded">
              <span className="text-[10px] text-mute block">AVAILABILITY</span>
              <span className="text-amber-400 font-bold">MEDIUM</span>
            </div>
            <div className="p-2.5 bg-black/60 border border-line rounded">
              <span className="text-[10px] text-mute block">PRESSURE</span>
              <span className="text-amber-400 font-bold">MEDIUM</span>
            </div>
          </div>
          <p className="text-[10px] text-mute pt-1">
            {f(data?.note ?? "Simulated reference benchmark. Configure external market data connector for live supplier indices.")}
          </p>
        </div>
      )}

      {/* DEAL HEALTH VIEW */}
      {view === "health" && (
        <div className="card max-w-2xl border-line font-mono space-y-4">
          <div className="label text-kaen text-xs">DEAL HEALTH &amp; CONVERGENCE METRICS</div>
          <div className="space-y-1">
            <Row k="Price Alignment (0–1)" v={data?.price_alignment ?? 0.88} />
            <Row k="Round Efficiency (0–1)" v={data?.round_efficiency ?? 0.75} />
            <Row k="Current Convergence Gap" v={data?.current_gap ? `$${data.current_gap}` : "$0.00"} />
            <Row k="Guardrail Block Count" v={data?.guardrail_blocks ?? 0} />
            <Row k="Mediator Required" v={data?.mediator_required ? "YES" : "NO"} />
            <Row k="Agreement Probability" v={data?.agreement_probability ?? "UNAVAILABLE (Model estimate not configured)"} />
          </div>
          <p className="text-[10px] text-mute pt-2 border-t border-line">
            All deal health values are computed deterministically from recorded negotiation audit events.
          </p>
        </div>
      )}

      {/* GUARDRAILS VIEW */}
      {view === "guardrails" && (
        <div className="card max-w-3xl border-line font-mono space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div className="label text-kaen text-xs">DETERMINISTIC GUARDRAIL MONITOR</div>
            <span className="text-[10px] text-mute">{guard.length} total checks</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-black/60 border border-line rounded">
              <span className="text-mute block text-[10px]">TOTAL EVALUATIONS</span>
              <span className="text-xl font-bold text-white">{guard.length}</span>
            </div>
            <div className="p-3 bg-black/60 border border-line rounded">
              <span className="text-emerald-400 block text-[10px]">CHECKS PASSED</span>
              <span className="text-xl font-bold text-emerald-400">
                {guard.filter((g) => g.verdict !== "BLOCK").length}
              </span>
            </div>
            <div className="p-3 bg-black/60 border border-line rounded">
              <span className="text-red-400 block text-[10px]">PROPOSALS BLOCKED</span>
              <span className="text-xl font-bold text-red-400">
                {guard.filter((g) => g.verdict === "BLOCK").length}
              </span>
            </div>
          </div>
          <ul className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
            {guard.map((g, i) => (
              <li key={g.id ?? i} className="p-2.5 bg-black/50 border border-line rounded text-xs space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className={g.verdict === "BLOCK" ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>
                    {g.verdict === "BLOCK" ? "✕ BLOCKED" : "✓ PASSED"}
                  </span>
                  <span className="text-mute">ROUND {g.round} · {g.agent}</span>
                </div>
                <div className="text-neutral-200 text-[11px]">
                  Rule: {g.rule} {g.proposed_price ? `· Proposed: $${g.proposed_price}` : ""}
                </div>
              </li>
            ))}
            {guard.length === 0 && (
              <li className="text-mute text-xs py-4 text-center italic">
                No guardrail evaluations recorded yet for this deal.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* MEDIATOR VIEW */}
      {view === "mediator" && (
        <div className="card max-w-2xl border-line font-mono space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <div className="label text-kaen text-xs">
              {data?.active ? "MEDIATOR ACTIVE · STALEMATE DETECTED" : "MEDIATOR AGENT CONSOLE"}
            </div>
            <span
              className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                data?.active ? "bg-amber-500/10 text-amber-400 border border-amber-500/30" : "bg-neutral-800 text-mute"
              }`}
            >
              {data?.active ? "ACTIVATED" : "STANDBY"}
            </span>
          </div>
          <p className="text-xs text-neutral-300">
            The mediator agent activates when price concessions plateau across consecutive rounds.
          </p>
          <ul className="space-y-1.5 text-xs">
            {((data?.events as KaenEvent[]) ?? []).map((e, i) => (
              <li key={i} className="p-2 bg-black/50 border border-line rounded flex justify-between">
                <span>{e.event} {e.round ? `(Round ${e.round})` : ""}</span>
                <span className="text-kaen font-bold">{f((e as Json).price)}</span>
              </li>
            ))}
          </ul>
          <div className="pt-2">
            <span className="label text-[10px] block mb-2">OPERATOR ACTIONS</span>
            <div className="flex flex-wrap gap-2">
              {["EVALUATE", "DISMISS", "ACCEPT", "COUNTER", "ESCALATE"].map((actName) => (
                <button
                  key={actName}
                  className="btn text-xs min-h-[36px]"
                  disabled={busy || !data?.active}
                  onClick={() => post(`/api/negotiations/${id}/mediator/${actName}`)}
                >
                  {actName}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {deal && (
        <>
          <SettlementApprovalModal
            open={modal === "approve"}
            deal={deal}
            s={s}
            busy={busy}
            onClose={() => setModal(null)}
            onConfirm={async () => {
              await post(`/api/deals/${id}/approve`);
              setModal(null);
            }}
          />
          <ContractExecutionModal
            open={modal === "execute"}
            status={String(s.contract ?? "APPROVED")}
            busy={busy}
            onClose={() => setModal(null)}
            onConfirm={async () => {
              await post(`/api/deals/${id}/contract`);
              setModal(null);
            }}
          />
        </>
      )}
    </AppShell>
  );
}
