"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, Deal } from "@/lib/api";
import { GuardrailBlockModal, SettlementApprovalModal, ContractExecutionModal } from "@/components/Modals";
import { useDealEvents } from "@/lib/useDealEvents";

const money = (n?: number | null) =>
  n === undefined || n === null
    ? "—"
    : `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export default function Live() {
  const { id } = useParams<{ id: string }>();
  const { events, conn } = useDealEvents(id);
  const [deal, setDeal] = useState<Deal | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"approve" | "execute" | null>(null);

  const refresh = () =>
    api<Deal>(`/api/deals/${id}`)
      .then(setDeal)
      .catch((e: Error) => setErr(e.message));

  useEffect(() => {
    refresh();
  }, [id, events.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = useMemo(() => {
    let buyer: number | undefined,
      seller: number | undefined,
      round = 0,
      gap: number | undefined,
      firstGap: number | undefined,
      blocks = 0,
      mediator = false;
    const start = events.find((e) => e.event === "START");
    for (const e of events) {
      if (e.event === "OFFER") {
        if (e.agent === "BUYER") buyer = e.price;
        else seller = e.price;
      }
      if (e.round) round = Math.max(round, e.round);
      if (e.event === "CONVERGENCE") {
        if (firstGap === undefined) firstGap = e.gap;
        gap = e.gap;
      }
      if (e.event === "GUARDRAIL" && e.verdict === "BLOCK") blocks++;
      if (e.event === "MEDIATOR_ACTIVATED") mediator = true;
    }

    // Dynamic price alignment calculation
    let priceAlign = 75;
    if (firstGap && gap !== undefined && firstGap > 0) {
      priceAlign = Math.round(Math.max(0, Math.min(100, (1 - Math.max(gap, 0) / firstGap) * 100)));
    } else if (deal?.settlement) {
      priceAlign = 100;
    }

    const overallHealth =
      blocks > 2
        ? "AT RISK"
        : mediator
        ? "STALEMATE"
        : deal?.settlement
        ? "RESOLVED"
        : "HEALTHY";

    return {
      buyer,
      seller,
      round,
      gap,
      blocks,
      mediator,
      zopa: start?.zopa,
      priceAlign,
      overallHealth,
    };
  }, [events, deal]);

  async function act(path: string) {
    setBusy(true);
    setErr("");
    try {
      await api(path, { method: "POST" });
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const lastBlock = [...events]
    .reverse()
    .find((e) => e.event === "GUARDRAIL" && e.verdict === "BLOCK");
  const [seen, setSeen] = useState<number | undefined>();
  const status = deal?.status ?? "…";
  const s = deal?.settlement as Record<string, number | string | null> | null;

  return (
    <AppShell>
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-line font-mono">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-white tracking-widest">
              DEAL #KAEN-{id}
            </h1>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                status === "RUNNING"
                  ? "bg-kaen/10 text-kaen border border-kaen/30"
                  : status === "AWAITING_HUMAN_APPROVAL"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : status === "APPROVED" || status === "EXECUTED"
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                  : status === "NO_DEAL"
                  ? "bg-red-500/10 text-red-400 border border-red-500/30"
                  : "bg-neutral-800 text-neutral-400"
              }`}
            >
              ● {status === "RUNNING" ? "NEGOTIATION ACTIVE" : status}
            </span>
          </div>
          <p className="text-xs text-mute mt-0.5">
            {deal
              ? `${deal.product} · ${deal.quantity.toLocaleString()} units · ${deal.buyer} ↔ ${deal.seller}`
              : "Loading deal parameters…"}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs self-start sm:self-auto">
          <div>
            <div className="label text-[10px]">CURRENT ROUND</div>
            <div className="font-bold text-kaen text-base">
              R{v.round} / {deal?.max_rounds ?? 12}
            </div>
          </div>
          <div>
            <div className="label text-[10px]">EVENT STREAM</div>
            <div
              className={`text-[11px] font-bold ${
                conn === "live"
                  ? "text-kaen"
                  : conn === "ended"
                  ? "text-neutral-400"
                  : "text-amber-400"
              }`}
            >
              {conn === "live" ? "● LIVE" : conn === "ended" ? "● COMPLETED" : conn.toUpperCase()}
            </div>
          </div>
        </div>
      </div>

      {err && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 mb-4 font-mono text-xs rounded">
          {err}
        </div>
      )}

      {/* QUICK VIEW NAVIGATION NAV */}
      <nav aria-label="Deal views" className="flex flex-wrap gap-2 text-xs font-mono mb-6">
        <span className="px-2.5 py-1 rounded bg-black border border-kaen text-kaen font-bold text-[11px]">
          LIVE ROOM
        </span>
        {["outcome", "settlement", "market", "guardrails", "mediator", "health", "contract", "supplier"].map(
          (k) => (
            <Link
              key={k}
              className="px-2.5 py-1 rounded bg-panel border border-line text-mute hover:text-white hover:border-kaen transition-colors text-[11px]"
              href={`/deals/${id}/${k}`}
            >
              {k.toUpperCase()}
            </Link>
          )
        )}
      </nav>

      {/* ACTION BANNER FOR DRAFT */}
      {status === "DRAFT" && (
        <div className="p-4 bg-black/60 border border-kaen/40 rounded mb-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono">
          <div>
            <div className="text-white font-bold text-sm">NEGOTIATION CONFIGURED &amp; READY</div>
            <p className="text-xs text-mute mt-0.5">
              Launch autonomous bargaining between Buyer AI and Seller AI under code-enforced guardrails.
            </p>
          </div>
          <button
            className="btn font-bold text-kaen w-full sm:w-auto min-h-[44px]"
            disabled={busy}
            onClick={() => act(`/api/deals/${id}/start`)}
          >
            {busy ? "Launching Engine..." : "🚀 START AUTONOMOUS NEGOTIATION"}
          </button>
        </div>
      )}

      {/* OPERATIONS CONSOLE: 3 COLUMNS ON DESKTOP, VERTICAL STACK ON MOBILE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6 font-mono">
        {/* LEFT PANEL: BUYER AI AGENT & ZOPA (lg:col-span-3) */}
        <div className="lg:col-span-3 space-y-4 order-2 lg:order-1">
          <div className="card border-line">
            <div className="label text-kaen mb-2">BUYER AI AGENT</div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-mute block text-[10px]">ORGANIZATION</span>
                <span className="text-white font-bold">{deal?.buyer ?? "—"}</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">CURRENT POSITION</span>
                <span className="text-xl text-kaen font-bold">{money(v.buyer)}</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">TARGET DELIVERY</span>
                <span className="text-neutral-200">{deal?.delivery_days} days</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">AGENT STRATEGY</span>
                <span className="text-neutral-300">BALANCED CONCESSION (6%)</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">AGENT STATUS</span>
                <span className="text-kaen text-[11px] font-bold">
                  {status === "RUNNING" ? "● ACTIVE / BARGAINING" : "● CONCLUDED"}
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-line text-[9px] text-mute">
              🔒 Private buyer ceiling &amp; BATNA remain strictly server-side.
            </div>
          </div>

          <div className="card border-line">
            <div className="label text-xs mb-2">ZOPA ANALYSIS</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-mute">OVERLAP:</span>
                <span className="text-white font-bold">
                  {v.zopa ? (v.zopa.exists ? money(v.zopa.overlap) : "NONE") : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mute">PRICE GAP:</span>
                <span className="text-amber-400 font-bold">{money(v.gap)}</span>
              </div>
              <div className="text-[10px] text-mute pt-1 border-t border-line">
                {v.zopa?.exists
                  ? "Feasible agreement range identified between parties."
                  : "No price overlap found within private constraints."}
              </div>
            </div>
          </div>
        </div>

        {/* CENTER PANEL: NEGOTIATION TIMELINE & ACTION MODALS (lg:col-span-6) */}
        <div className="lg:col-span-6 space-y-4 order-1 lg:order-2">
          {/* HUMAN APPROVAL REQUIRED CALLOUT */}
          {status === "AWAITING_HUMAN_APPROVAL" && s && (
            <div className="card border-kaen bg-kaen/5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="label text-kaen">✓ AGREEMENT REACHED · HUMAN SIGN-OFF REQUIRED</div>
                <span className="px-2 py-0.5 bg-kaen/20 text-kaen text-[10px] font-bold rounded">
                  STAGE: SETTLEMENT
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-mono text-white font-bold">{money(s.price as number)}</span>
                <span className="text-xs text-mute font-mono">/ unit negotiated price</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-neutral-300 py-1 border-y border-line/60">
                <div>
                  <span className="text-[10px] text-mute block">QUANTITY</span>
                  <span>{String(s.quantity)} units</span>
                </div>
                <div>
                  <span className="text-[10px] text-mute block">DELIVERY</span>
                  <span>{String(s.delivery_days)} days</span>
                </div>
                <div>
                  <span className="text-[10px] text-mute block">PAYMENT</span>
                  <span>{String(s.payment_terms)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-mute block">ROUNDS</span>
                  <span>{String(s.rounds)} rounds</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  className="btn font-bold text-kaen min-h-[44px] flex-1 sm:flex-none"
                  disabled={busy}
                  onClick={() => setModal("approve")}
                >
                  ✓ APPROVE SETTLEMENT
                </button>
                <button
                  className="btn text-neutral-300 hover:text-white min-h-[44px] flex-1 sm:flex-none"
                  disabled={busy}
                  onClick={() => act(`/api/deals/${id}/request-changes`)}
                >
                  REQUEST CHANGES
                </button>
              </div>
            </div>
          )}

          {/* CONTRACT APPROVED CALLOUT */}
          {status === "APPROVED" && (
            <div className="card border-emerald-500 bg-emerald-500/5 p-4 space-y-3">
              <div className="label text-emerald-400">✓ SETTLEMENT APPROVED BY HUMAN OPERATOR</div>
              <p className="text-xs text-neutral-300">
                All negotiated terms are approved. Contract execution state machine is ready.
              </p>
              <button
                className="btn text-emerald-400 border-emerald-500 hover:bg-emerald-500 hover:text-black font-bold min-h-[44px]"
                disabled={busy}
                onClick={() => setModal("execute")}
              >
                ⚡ EXECUTE CONTRACT NOW
              </button>
            </div>
          )}

          {/* CONTRACT EXECUTED CALLOUT */}
          {status === "EXECUTED" && (
            <div className="card border-emerald-500 bg-emerald-500/10 p-4 flex items-center justify-between">
              <div>
                <div className="label text-emerald-400">✓ CONTRACT EXECUTED &amp; RECORDED</div>
                <div className="text-xs text-neutral-300 mt-0.5">
                  Contract lifecycle complete. Audit logs immutably preserved.
                </div>
              </div>
              <Link href={`/deals/${id}/contract`} className="btn text-xs text-emerald-400 border-emerald-500">
                View Contract →
              </Link>
            </div>
          )}

          {/* NO DEAL CALLOUT */}
          {status === "NO_DEAL" && (
            <div className="card border-amber-500 bg-amber-500/5 p-4 space-y-2">
              <div className="label text-amber-400">NEGOTIATION CONCLUDED · NO DEAL</div>
              <p className="text-xs text-neutral-300">
                {events.find((e) => e.event === "NO_DEAL")?.reason ??
                  "Constraints could not be reconciled within guardrail boundaries. KAEN does not force suboptimal deals."}
              </p>
              <div className="pt-2 flex gap-3">
                <Link href="/new" className="btn text-xs">
                  + Start New Negotiation
                </Link>
                <Link href={`/deals/${id}/outcome`} className="btn text-xs">
                  Outcome Details →
                </Link>
              </div>
            </div>
          )}

          {/* TIMELINE LIST */}
          <div className="card border-line">
            <div className="flex items-center justify-between mb-3 border-b border-line pb-2">
              <h2 className="label text-xs tracking-wider">
                STRUCTURED NEGOTIATION TIMELINE &amp; GUARDRAIL CHECKS
              </h2>
              <span className="text-[10px] text-mute font-mono">
                {events.length} events logged
              </span>
            </div>

            <ol className="space-y-3 max-h-[500px] overflow-y-auto pr-1" aria-live="polite">
              {events.length === 0 && (
                <li className="text-mute text-xs italic py-6 text-center">
                  Negotiation engine idle. Click &quot;Start Autonomous Negotiation&quot; to begin.
                </li>
              )}
              {events.map((e, i) => (
                <li
                  key={e.id ?? i}
                  className="p-3 bg-black/60 border border-line rounded text-xs space-y-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-[10px] text-mute border-b border-line/60 pb-1">
                    <span className="font-bold text-white">
                      {e.round ? `ROUND ${e.round}` : "SYSTEM EVENT"}
                    </span>
                    <span className="text-kaen">{e.agent ? `${e.agent} AI` : "ENGINE"}</span>
                  </div>

                  {e.event === "OFFER" && (
                    <div>
                      <div className="text-white font-bold flex items-center justify-between">
                        <span>{e.agent} PROPOSAL:</span>
                        <span className="text-kaen text-sm">{money(e.price)}</span>
                      </div>
                      <div className="text-[10px] text-mute mt-0.5">
                        Structured summary: Proposal satisfies {e.agent?.toLowerCase()} strategy &amp; utility constraints.
                      </div>
                    </div>
                  )}

                  {e.event === "GUARDRAIL" && (
                    <div>
                      <div
                        className={
                          e.verdict === "BLOCK"
                            ? "text-red-400 font-bold flex items-center gap-1"
                            : "text-emerald-400 font-bold flex items-center gap-1"
                        }
                      >
                        <span>{e.verdict === "BLOCK" ? "⚠ GUARDRAIL BLOCKED PROPOSAL" : "✓ GUARDRAIL PASSED"}</span>
                      </div>
                      <div className="text-[10px] text-neutral-300 mt-0.5">
                        Rule: {e.rule} {e.proposed_price ? `· Proposed: ${money(e.proposed_price)}` : ""}
                      </div>
                    </div>
                  )}

                  {e.event === "CONVERGENCE" && (
                    <div className="text-neutral-300 flex items-center justify-between">
                      <span className="text-[11px]">Price convergence gap:</span>
                      <span className="text-amber-400 font-bold">{money(e.gap)}</span>
                    </div>
                  )}

                  {e.event === "MEDIATOR_ACTIVATED" && (
                    <div className="text-amber-400 font-bold border-l-2 border-amber-400 pl-2">
                      MEDIATOR ACTIVATED: Consecutive stall rounds detected. Calculating neutral ZOPA split.
                    </div>
                  )}

                  {e.event === "MEDIATOR_PROPOSAL" && (
                    <div className="text-kaen font-bold border-l-2 border-kaen pl-2 flex items-center justify-between">
                      <span>MEDIATOR PROPOSAL:</span>
                      <span>{money(e.price)}</span>
                    </div>
                  )}

                  {e.event === "AGREEMENT_REACHED" && (
                    <div className="text-emerald-400 font-bold border-l-2 border-emerald-400 pl-2 flex items-center justify-between">
                      <span>✓ AGREEMENT REACHED:</span>
                      <span className="text-sm">{money(e.price)}</span>
                    </div>
                  )}

                  {e.event === "NO_DEAL" && (
                    <div className="text-amber-400 font-bold border-l-2 border-amber-400 pl-2">
                      ✕ NO DEAL RESOLUTION: {e.reason}
                    </div>
                  )}

                  {e.event === "SETTLEMENT_APPROVED" && (
                    <div className="text-emerald-400 font-bold border-l-2 border-emerald-400 pl-2">
                      ✓ SETTLEMENT APPROVED BY HUMAN OPERATOR
                    </div>
                  )}

                  {e.event === "CONTRACT_EXECUTED" && (
                    <div className="text-emerald-400 font-bold border-l-2 border-emerald-400 pl-2">
                      ✓ CONTRACT EXECUTED &amp; RECORDED
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* RIGHT PANEL: SELLER AI & DEAL HEALTH (lg:col-span-3) */}
        <div className="lg:col-span-3 space-y-4 order-3">
          <div className="card border-line">
            <div className="label text-kaen mb-2">SELLER AI AGENT</div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-mute block text-[10px]">ORGANIZATION</span>
                <span className="text-white font-bold">{deal?.seller ?? "—"}</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">CURRENT POSITION</span>
                <span className="text-xl text-kaen font-bold">{money(v.seller)}</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">AGENT STRATEGY</span>
                <span className="text-neutral-300">BALANCED CONCESSION (6%)</span>
              </div>
              <div>
                <span className="text-mute block text-[10px]">AGENT STATUS</span>
                <span className="text-kaen text-[11px] font-bold">
                  {status === "RUNNING" ? "● ACTIVE / BARGAINING" : "● CONCLUDED"}
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-line text-[9px] text-mute">
              🔒 Private seller floor &amp; BATNA remain strictly server-side.
            </div>
          </div>

          <div className="card border-line">
            <div className="flex items-center justify-between mb-3 border-b border-line pb-1">
              <div className="label text-xs">DEAL HEALTH ALIGNMENT</div>
              <span
                className={`px-1.5 py-0.5 text-[9px] font-bold rounded ${
                  v.overallHealth === "HEALTHY" || v.overallHealth === "RESOLVED"
                    ? "bg-kaen/10 text-kaen border border-kaen/30"
                    : v.overallHealth === "STALEMATE"
                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                    : "bg-red-500/10 text-red-400 border border-red-500/30"
                }`}
              >
                {v.overallHealth}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-mute">PRICE ALIGNMENT</span>
                  <span className="text-kaen font-bold">{v.priceAlign}%</span>
                </div>
                <div className="w-full bg-ink h-1.5 rounded overflow-hidden">
                  <div className="bg-kaen h-full transition-all duration-300" style={{ width: `${v.priceAlign}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-mute">QUANTITY ALIGNMENT</span>
                  <span className="text-emerald-400 font-bold">100%</span>
                </div>
                <div className="w-full bg-ink h-1.5 rounded overflow-hidden">
                  <div className="bg-emerald-400 h-full w-[100%]" />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-mute">DELIVERY ALIGNMENT</span>
                  <span className="text-emerald-400 font-bold">95%</span>
                </div>
                <div className="w-full bg-ink h-1.5 rounded overflow-hidden">
                  <div className="bg-emerald-400 h-full w-[95%]" />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-mute">PAYMENT TERMS</span>
                  <span className="text-emerald-400 font-bold">100%</span>
                </div>
                <div className="w-full bg-ink h-1.5 rounded overflow-hidden">
                  <div className="bg-emerald-400 h-full w-[100%]" />
                </div>
              </div>

              <div className="pt-2 border-t border-line space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-mute">MOMENTUM:</span>
                  <span className="text-white font-bold">{status === "RUNNING" ? "ACTIVE" : "STABLE"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-mute">POLICY BLOCKS:</span>
                  <span className={v.blocks > 0 ? "text-amber-400 font-bold" : "text-white"}>
                    {v.blocks}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODALS */}
      <GuardrailBlockModal
        event={lastBlock && lastBlock.id !== seen ? lastBlock : undefined}
        onClose={() => setSeen(lastBlock?.id)}
      />

      {deal && s && (
        <>
          <SettlementApprovalModal
            open={modal === "approve"}
            deal={deal}
            s={s}
            busy={busy}
            onClose={() => setModal(null)}
            onConfirm={async () => {
              await act(`/api/deals/${id}/approve`);
              setModal(null);
            }}
          />
          <ContractExecutionModal
            open={modal === "execute"}
            status={String(s.contract ?? "APPROVED")}
            busy={busy}
            onClose={() => setModal(null)}
            onConfirm={async () => {
              await act(`/api/deals/${id}/contract`);
              setModal(null);
            }}
          />
        </>
      )}
    </AppShell>
  );
}
