"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";

type Item = {
  id: number;
  status: string;
  rounds: number;
  final_price: number | null;
  duration_s: number | null;
  buyer?: string;
  seller?: string;
  product?: string;
};

const FILTERS: [string, string][] = [
  ["", "All"],
  ["EXECUTED", "Closed"],
  ["NO_DEAL", "No Deal"],
  ["RUNNING", "Active"],
  ["AWAITING_HUMAN_APPROVAL", "Pending Approval"],
];

export default function History() {
  const [st, setSt] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ total: number; items: Item[] } | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<{ total: number; items: Item[] }>(
      `/api/history?status=${st}&q=${encodeURIComponent(q)}&page=${page}`
    )
      .then(setD)
      .catch((e: Error) => setErr(e.message));
  }, [st, q, page]);

  async function csv() {
    const r = await fetch(
      `/api/history?fmt=csv&status=${st}&q=${encodeURIComponent(q)}`,
      { credentials: "same-origin" }
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = "kaen-history.csv";
    a.click();
  }

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 font-mono">
        <div>
          <h1 className="tracking-widest text-sm text-kaen font-bold">
            NEGOTIATION HISTORY &amp; ARCHIVE
          </h1>
          <p className="text-xs text-mute mt-0.5">
            Audit-logged record of autonomous procurement negotiations.
          </p>
        </div>
        <button
          className="btn min-h-[40px] flex items-center justify-center self-start sm:self-auto"
          onClick={csv}
        >
          Export CSV Archive
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row gap-3 mb-6 font-mono">
        <div className="flex flex-wrap gap-1.5 flex-1">
          {FILTERS.map(([v, t]) => (
            <button
              key={t}
              aria-pressed={st === v}
              className={`px-3 py-1.5 rounded text-xs transition-colors min-h-[38px] ${
                st === v
                  ? "bg-black text-kaen border border-kaen font-bold"
                  : "bg-panel text-mute border border-line hover:text-white"
              }`}
              onClick={() => {
                setSt(v);
                setPage(1);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          aria-label="Search deals"
          placeholder="Search deal #, party, product…"
          className="input max-w-sm min-h-[38px] text-xs font-mono"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {err && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 mb-6 font-mono text-xs rounded">
          {err}
        </div>
      )}

      {/* Desktop Table View (md+) */}
      <div className="hidden md:block card overflow-x-auto border-line font-mono text-xs">
        <table className="w-full">
          <thead>
            <tr className="label text-left border-b border-line pb-2">
              <th scope="col" className="py-2.5 pr-4">Deal ID</th>
              <th scope="col" className="py-2.5 pr-4">Status</th>
              <th scope="col" className="py-2.5 pr-4">Rounds</th>
              <th scope="col" className="py-2.5 pr-4">Final Price</th>
              <th scope="col" className="py-2.5 pr-4">Duration</th>
              <th scope="col" className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {d?.items.map((i) => (
              <tr key={i.id} className="border-t border-line hover:bg-black/50 transition-colors">
                <td className="py-3 pr-4 font-bold text-white">#KAEN-{i.id}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      i.status === "RUNNING"
                        ? "bg-kaen/10 text-kaen border border-kaen/30"
                        : i.status === "AWAITING_HUMAN_APPROVAL"
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                        : i.status === "EXECUTED" || i.status === "APPROVED"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                        : i.status === "NO_DEAL"
                        ? "bg-red-500/10 text-red-400 border border-red-500/30"
                        : "bg-neutral-800 text-neutral-400"
                    }`}
                  >
                    {i.status}
                  </span>
                </td>
                <td className="py-3 pr-4 text-neutral-300">{i.rounds} rounds</td>
                <td className="py-3 pr-4 font-bold text-kaen">
                  {i.final_price !== null && i.final_price !== undefined
                    ? `$${Number(i.final_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                    : "—"}
                </td>
                <td className="py-3 pr-4 text-mute">
                  {i.duration_s !== null && i.duration_s !== undefined ? `${i.duration_s}s` : "—"}
                </td>
                <td className="py-3 text-right">
                  <Link
                    className="btn px-3 py-1 text-[11px] min-h-[32px] inline-flex items-center"
                    href={`/deals/${i.id}`}
                  >
                    View Room →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {d && d.items.length === 0 && (
          <p className="text-mute text-center py-8">No matching negotiations found.</p>
        )}
      </div>

      {/* Mobile Card View (< md) */}
      <div className="md:hidden space-y-3 font-mono text-xs">
        {d?.items.map((i) => (
          <div key={i.id} className="p-3 bg-black/60 border border-line rounded space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">#KAEN-{i.id}</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  i.status === "RUNNING"
                    ? "bg-kaen/10 text-kaen border border-kaen/30"
                    : i.status === "AWAITING_HUMAN_APPROVAL"
                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                    : i.status === "EXECUTED" || i.status === "APPROVED"
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                    : i.status === "NO_DEAL"
                    ? "bg-red-500/10 text-red-400 border border-red-500/30"
                    : "bg-neutral-800 text-neutral-400"
                }`}
              >
                {i.status}
              </span>
            </div>
            <div className="flex justify-between text-neutral-300">
              <span>Rounds: {i.rounds}</span>
              <span className="text-kaen font-bold">
                {i.final_price !== null && i.final_price !== undefined
                  ? `$${Number(i.final_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                  : "—"}
              </span>
            </div>
            <div className="pt-2 border-t border-line/60">
              <Link
                className="btn px-3 py-2 text-xs w-full text-center min-h-[40px] flex items-center justify-center font-bold"
                href={`/deals/${i.id}`}
              >
                View Live Negotiation Room →
              </Link>
            </div>
          </div>
        ))}

        {d && d.items.length === 0 && (
          <p className="text-mute text-center py-8 card border-line">
            No matching negotiations found.
          </p>
        )}
      </div>

      {/* Pagination Controls */}
      <div className="flex justify-between items-center mt-4 font-mono text-xs">
        <button
          className="btn min-h-[40px] px-3"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          ← Prev
        </button>
        <span className="text-mute">
          Page {page} · {d?.total ?? 0} total deals
        </span>
        <button
          className="btn min-h-[40px] px-3"
          disabled={!d || page * 20 >= d.total}
          onClick={() => setPage(page + 1)}
        >
          Next →
        </button>
      </div>
    </AppShell>
  );
}
