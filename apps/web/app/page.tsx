"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, Deal } from "@/lib/api";

type ActivityItem = {
  id: number;
  deal_id: number;
  event: string;
  time: string;
  agent: string;
  round?: number;
  summary: string;
};

type Pipeline = {
  created: number;
  negotiating: number;
  mediator: number;
  agreement: number;
  no_deal: number;
};

type Stats = {
  active: number;
  awaiting_approval: number;
  closed: number;
  no_deal: number;
  draft: number;
  guardrail_blocks: number;
  avg_savings: number | null;
  savings_deals_count: number;
  pipeline?: Pipeline;
  recent_activity?: ActivityItem[];
};

export default function Dashboard() {
  const [s, setS] = useState<Stats | null>(null);
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api<Stats>("/api/dashboard"), api<Deal[]>("/api/deals")])
      .then(([a, b]) => {
        setS(a);
        setDeals(b);
      })
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const totalClosed = s ? s.closed + s.awaiting_approval : 0;

  return (
    <AppShell>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono tracking-widest text-sm text-kaen font-bold">
              KAEN OPERATIONS CONSOLE / DASHBOARD
            </h1>
            <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 font-mono text-[9px] rounded tracking-wider">
              DEMO ENVIRONMENT · SIMULATED DATA
            </span>
          </div>
          <p className="text-xs text-mute font-mono mt-0.5">
            AI THAT NEGOTIATES. DEALS THAT DELIVER.
          </p>
          <p className="text-[10px] text-neutral-400 font-mono mt-0.5">
            Principle: AI Proposes → Code Validates → System Executes → Human Approves
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link href="/new" className="btn min-h-[40px] flex items-center justify-center font-bold">
            + New Negotiation
          </Link>
        </div>
      </div>

      {err && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 mb-6 font-mono text-xs rounded">
          {err}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="card border-line">
          <div className="label">ACTIVE NEGOTIATIONS</div>
          <div className="text-2xl sm:text-3xl mt-2 font-mono text-white font-bold">
            {s ? s.active : <span className="inline-block h-8 w-10 bg-line animate-pulse rounded" />}
          </div>
          <p className="text-[10px] text-mute font-mono mt-1">Autonomous rounds in progress</p>
        </div>

        <div className="card border-kaen/40">
          <div className="label text-kaen">DEALS CLOSED</div>
          <div className="text-2xl sm:text-3xl mt-2 font-mono text-kaen font-bold">
            {s ? totalClosed : <span className="inline-block h-8 w-10 bg-line animate-pulse rounded" />}
          </div>
          <p className="text-[10px] text-mute font-mono mt-1">
            {s?.awaiting_approval ? `${s.awaiting_approval} pending sign-off · ` : ""}
            {s?.closed ?? 0} executed
          </p>
        </div>

        <div className="card border-line">
          <div className="label">AVERAGE SAVINGS</div>
          <div className="text-2xl sm:text-3xl mt-2 font-mono text-white font-bold">
            {s ? (
              totalClosed > 0 && s.avg_savings !== null ? (
                <span>
                  {s.avg_savings}% <span className="text-xs text-mute font-normal">*</span>
                </span>
              ) : (
                <span className="text-mute text-xl font-normal">—</span>
              )
            ) : (
              <span className="inline-block h-8 w-10 bg-line animate-pulse rounded" />
            )}
          </div>
          <p className="text-[10px] text-mute font-mono mt-1">
            {s && totalClosed > 0 && s.avg_savings !== null ? (
              <span className="text-amber-400">Based on {s.savings_deals_count} simulated deals</span>
            ) : (
              "No completed deals"
            )}
          </p>
        </div>

        <div className="card border-line">
          <div className="label">GUARDRAIL EVENTS</div>
          <div className="text-2xl sm:text-3xl mt-2 font-mono text-white font-bold">
            {s ? s.guardrail_blocks : <span className="inline-block h-8 w-10 bg-line animate-pulse rounded" />}
          </div>
          <p className="text-[10px] text-mute font-mono mt-1">Deterministic policy blocks</p>
        </div>
      </div>

      {/* Negotiation Pipeline */}
      <div className="card border-line mb-6 font-mono text-xs">
        <div className="flex items-center justify-between mb-3 border-b border-line pb-2">
          <h2 className="label text-xs tracking-wider">NEGOTIATION PIPELINE</h2>
          <span className="text-[10px] text-mute font-mono">Real-time status breakdown</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="p-2.5 bg-black/50 border border-line rounded">
            <span className="text-[10px] text-mute block">CREATED / DRAFT</span>
            <span className="text-lg font-bold text-neutral-300">{s?.pipeline?.created ?? s?.draft ?? 0}</span>
          </div>
          <div className="p-2.5 bg-black/50 border border-kaen/40 rounded">
            <span className="text-[10px] text-kaen block">NEGOTIATING</span>
            <span className="text-lg font-bold text-kaen">{s?.pipeline?.negotiating ?? s?.active ?? 0}</span>
          </div>
          <div className="p-2.5 bg-black/50 border border-amber-500/30 rounded">
            <span className="text-[10px] text-amber-400 block">MEDIATOR</span>
            <span className="text-lg font-bold text-amber-400">{s?.pipeline?.mediator ?? 0}</span>
          </div>
          <div className="p-2.5 bg-black/50 border border-emerald-500/30 rounded">
            <span className="text-[10px] text-emerald-400 block">AGREEMENT</span>
            <span className="text-lg font-bold text-emerald-400">{s?.pipeline?.agreement ?? totalClosed}</span>
          </div>
          <div className="p-2.5 bg-black/50 border border-red-500/30 rounded col-span-2 sm:col-span-1">
            <span className="text-[10px] text-red-400 block">NO DEAL</span>
            <span className="text-lg font-bold text-red-400">{s?.pipeline?.no_deal ?? s?.no_deal ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Two-Column Grid: Active Negotiations Table + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Negotiations Table (lg:col-span-8) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="card border-line">
            <div className="flex items-center justify-between mb-3 border-b border-line pb-2">
              <h2 className="label text-xs tracking-wider">ACTIVE NEGOTIATIONS</h2>
              <span className="text-[10px] text-mute font-mono">
                {deals ? `${deals.length} deals on record` : "Loading..."}
              </span>
            </div>

            {/* Desktop Table View (hidden on small mobile, visible on md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="label text-left border-b border-line text-mute">
                    <th scope="col" className="py-2 pr-3">Deal ID</th>
                    <th scope="col" className="py-2 pr-3">Buyer</th>
                    <th scope="col" className="py-2 pr-3">Seller</th>
                    <th scope="col" className="py-2 pr-3">Product / Category</th>
                    <th scope="col" className="py-2 pr-3">Quantity</th>
                    <th scope="col" className="py-2 pr-3">Stage</th>
                    <th scope="col" className="py-2 pr-3">Status</th>
                    <th scope="col" className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {deals?.map((d) => (
                    <tr key={d.id} className="border-t border-line hover:bg-black/50 transition-colors">
                      <td className="py-3 pr-3 font-mono font-bold text-white">#KAEN-{d.id}</td>
                      <td className="pr-3 text-neutral-200">{d.buyer}</td>
                      <td className="pr-3 text-neutral-200">{d.seller}</td>
                      <td className="pr-3 text-neutral-300 max-w-[150px] truncate">{d.product}</td>
                      <td className="pr-3 font-mono text-neutral-300">{d.quantity.toLocaleString()}</td>
                      <td className="pr-3 font-mono text-neutral-400 text-[11px]">
                        {d.status === "RUNNING"
                          ? "Agent Bargaining"
                          : d.status === "AWAITING_HUMAN_APPROVAL"
                          ? "Pending Approval"
                          : d.status === "APPROVED" || d.status === "EXECUTED"
                          ? "Executed"
                          : d.status === "NO_DEAL"
                          ? "No Deal"
                          : "Draft"}
                      </td>
                      <td className="pr-3 font-mono text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            d.status === "RUNNING"
                              ? "bg-kaen/10 text-kaen border border-kaen/30"
                              : d.status === "AWAITING_HUMAN_APPROVAL"
                              ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                              : d.status === "EXECUTED" || d.status === "APPROVED"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                              : d.status === "NO_DEAL"
                              ? "bg-red-500/10 text-red-400 border border-red-500/30"
                              : "bg-neutral-800 text-neutral-400"
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          className="btn px-3 py-1 text-[10px] min-h-[32px] inline-flex items-center"
                          href={`/deals/${d.id}`}
                        >
                          Open Room →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (visible on < md) */}
            <div className="md:hidden space-y-3">
              {deals?.map((d) => (
                <div key={d.id} className="p-3 bg-black/60 border border-line rounded font-mono text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">#KAEN-{d.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        d.status === "RUNNING"
                          ? "bg-kaen/10 text-kaen border border-kaen/30"
                          : d.status === "AWAITING_HUMAN_APPROVAL"
                          ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                          : d.status === "EXECUTED" || d.status === "APPROVED"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : d.status === "NO_DEAL"
                          ? "bg-red-500/10 text-red-400 border border-red-500/30"
                          : "bg-neutral-800 text-neutral-400"
                      }`}
                    >
                      {d.status}
                    </span>
                  </div>
                  <div className="text-neutral-200 font-bold">{d.product}</div>
                  <div className="text-[11px] text-mute flex justify-between">
                    <span>{d.buyer} ↔ {d.seller}</span>
                    <span>{d.quantity.toLocaleString()} units</span>
                  </div>
                  <div className="pt-2 border-t border-line/60 flex justify-end">
                    <Link
                      className="btn px-3 py-1.5 text-xs w-full text-center min-h-[40px] flex items-center justify-center font-bold"
                      href={`/deals/${d.id}`}
                    >
                      Open Live Negotiation Room →
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Empty State */}
            {deals?.length === 0 && !loading && (
              <div className="text-center py-10 font-mono">
                <div className="label text-neutral-400 mb-2">NO ACTIVE NEGOTIATIONS</div>
                <p className="text-mute text-xs mb-4">
                  Start an autonomous procurement negotiation between Buyer AI and Seller AI.
                </p>
                <Link href="/new" className="btn inline-block">
                  + New Negotiation
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Recent Agent Activity Feed (lg:col-span-4) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="card border-line">
            <div className="flex items-center justify-between mb-3 border-b border-line pb-2">
              <h2 className="label text-xs tracking-wider">RECENT AGENT ACTIVITY</h2>
              <span className="w-2 h-2 rounded-full bg-kaen animate-pulse" />
            </div>

            <ol className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1 font-mono text-xs">
              {s?.recent_activity && s.recent_activity.length > 0 ? (
                s.recent_activity.map((a) => (
                  <li key={a.id} className="p-2.5 bg-black/50 border border-line rounded space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-mute">
                      <span className="text-white font-bold">
                        {a.time ? a.time : "TIME"} · DEAL #{a.deal_id}
                      </span>
                      {a.round ? (
                        <span className="text-kaen font-bold">R{a.round}</span>
                      ) : (
                        <span>SYSTEM</span>
                      )}
                    </div>
                    <div className="text-neutral-200 text-[11px] leading-tight">
                      {a.summary}
                    </div>
                  </li>
                ))
              ) : (
                <li className="text-mute text-xs py-4 text-center italic">
                  No recent activity recorded yet.
                </li>
              )}
            </ol>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
