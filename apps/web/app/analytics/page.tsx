"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";

type DealItem = {
  id: number;
  status: string;
  rounds: number;
  final_price: number | null;
  benchmark: number | null;
  duration_s: number | null;
};

type AnalyticsData = {
  total: number;
  closed: number;
  no_deal: number;
  agreement_rate: number | null;
  avg_rounds: number | null;
  avg_duration_s: number | null;
  mediator_interventions: number;
  guardrail_blocks: number;
  per_deal: DealItem[];
};

export default function Analytics() {
  const [a, setA] = useState<AnalyticsData | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<AnalyticsData>("/api/analytics")
      .then(setA)
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const maxRounds = Math.max(1, ...(a?.per_deal.map((d) => d.rounds) ?? [1]));

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 font-mono">
        <div>
          <h1 className="tracking-widest text-sm text-kaen font-bold">
            ANALYTICS &amp; PROCUREMENT INTELLIGENCE
          </h1>
          <p className="text-xs text-mute mt-0.5">
            Derived entirely from persisted negotiation audit events and executed contracts.
          </p>
        </div>
        <Link href="/history" className="btn min-h-[40px] flex items-center justify-center self-start sm:self-auto text-xs">
          View History Archive →
        </Link>
      </div>

      {err && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 mb-6 font-mono text-xs rounded">
          {err}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 font-mono">
        <div className="card border-line">
          <div className="label">TOTAL NEGOTIATIONS</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {a ? a.total : "…"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Autonomous runs recorded</p>
        </div>

        <div className="card border-kaen/40">
          <div className="label text-kaen">CLOSED DEALS</div>
          <div className="text-2xl sm:text-3xl font-bold text-kaen mt-1">
            {a ? a.closed : "…"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Agreed &amp; Executed</p>
        </div>

        <div className="card border-line">
          <div className="label">NO DEAL OUTCOMES</div>
          <div className="text-2xl sm:text-3xl font-bold text-amber-400 mt-1">
            {a ? a.no_deal : "…"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">ZOPA bounds respected</p>
        </div>

        <div className="card border-line">
          <div className="label">AGREEMENT RATE</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {a ? (a.agreement_rate !== null ? `${Math.round(a.agreement_rate * 100)}%` : "—") : "…"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">
            {a?.agreement_rate !== null ? "Successful resolution rate" : "NOT ENOUGH DATA"}
          </p>
        </div>

        <div className="card border-line">
          <div className="label">AVERAGE ROUNDS</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {a?.avg_rounds ?? "—"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Rounds to resolution</p>
        </div>

        <div className="card border-line">
          <div className="label">AVERAGE DURATION</div>
          <div className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {a?.avg_duration_s !== null && a?.avg_duration_s !== undefined ? `${a.avg_duration_s}s` : "—"}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Execution elapsed time</p>
        </div>

        <div className="card border-line">
          <div className="label">MEDIATOR ACTIVATIONS</div>
          <div className="text-2xl sm:text-3xl font-bold text-amber-400 mt-1">
            {a?.mediator_interventions ?? 0}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Stalemate split interventions</p>
        </div>

        <div className="card border-line">
          <div className="label">GUARDRAIL BLOCKS</div>
          <div className="text-2xl sm:text-3xl font-bold text-red-400 mt-1">
            {a?.guardrail_blocks ?? 0}
          </div>
          <p className="text-[10px] text-mute mt-0.5">Policy violations prevented</p>
        </div>
      </div>

      {/* Visual Analysis Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
        {/* Rounds Distribution by Negotiation (lg:col-span-7) */}
        <div className="lg:col-span-7 card border-line space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-2">
            <h2 className="label text-xs tracking-wider">ROUNDS DISTRIBUTION PER NEGOTIATION</h2>
            <span className="text-[10px] text-mute">Recorded runs</span>
          </div>

          <div className="space-y-3">
            {a?.per_deal.map((d) => {
              const widthPct = Math.round((d.rounds / maxRounds) * 100);
              return (
                <div key={d.id} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-white font-bold">#KAEN-{d.id}</span>
                    <span className="text-mute">
                      {d.rounds} rounds · <span className="text-kaen">{d.status}</span>
                    </span>
                  </div>
                  <div className="w-full bg-ink h-2.5 rounded overflow-hidden border border-line/40">
                    <div
                      className="bg-kaen h-full transition-all duration-300"
                      style={{ width: `${Math.max(5, widthPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {a && a.per_deal.length === 0 && !loading && (
              <p className="text-mute text-center py-8">
                NOT ENOUGH DATA · Start negotiations to view rounds distribution.
              </p>
            )}
          </div>
        </div>

        {/* Outcome Breakdown & Benchmark Comparison (lg:col-span-5) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Outcome Breakdown */}
          <div className="card border-line space-y-3">
            <div className="label text-xs tracking-wider border-b border-line pb-2">
              OUTCOMES BREAKDOWN
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center p-2.5 bg-black/50 border border-line rounded">
                <span className="text-emerald-400">AGREEMENT / CLOSED</span>
                <span className="font-bold text-white">{a?.closed ?? 0}</span>
              </div>
              <div className="flex justify-between items-center p-2.5 bg-black/50 border border-line rounded">
                <span className="text-amber-400">NO DEAL (NO OVERLAP)</span>
                <span className="font-bold text-white">{a?.no_deal ?? 0}</span>
              </div>
              <div className="flex justify-between items-center p-2.5 bg-black/50 border border-line rounded">
                <span className="text-kaen">IN FLIGHT / ACTIVE</span>
                <span className="font-bold text-white">
                  {a ? a.total - a.closed - a.no_deal : 0}
                </span>
              </div>
            </div>
          </div>

          {/* Real Price vs Market Benchmark Snapshot */}
          <div className="card border-line space-y-3">
            <div className="label text-xs tracking-wider border-b border-line pb-2">
              PRICING RESOLUTION VS BENCHMARK
            </div>
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {a?.per_deal
                .filter((d) => d.final_price !== null)
                .map((d) => (
                  <div key={d.id} className="p-2.5 bg-black/50 border border-line rounded flex justify-between items-center">
                    <div>
                      <div className="text-white font-bold">#KAEN-{d.id}</div>
                      <div className="text-[10px] text-mute">
                        Benchmark: {d.benchmark ? `$${d.benchmark}` : "—"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-kaen font-bold text-sm">
                        ${d.final_price ? Number(d.final_price).toLocaleString(undefined, { minimumFractionDigits: 2 }) : "—"}
                      </div>
                      <div className="text-[10px] text-emerald-400">Settled</div>
                    </div>
                  </div>
                ))}

              {a?.per_deal.filter((d) => d.final_price !== null).length === 0 && (
                <p className="text-mute text-center py-4 italic">
                  No settled prices recorded yet.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
