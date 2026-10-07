"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import AppShell from "@/components/AppShell";
import { api, Deal } from "@/lib/api";

const num = z.coerce.number().positive("Must be greater than 0");

const Schema = z
  .object({
    buyer: z.string().min(2, "Buyer name required"),
    seller: z.string().min(2, "Seller name required"),
    product: z.string().min(2, "Deal/Product name required"),
    category: z.string().default("Hardware"),
    quantity: num.int(),
    currency: z.string().default("USD"),
    delivery_days: num.int(),
    warranty_months: z.preprocess(
      (v) => (v === "" || v === undefined ? undefined : v),
      z.coerce.number().int().min(0).max(120).optional()
    ),
    max_rounds: z.coerce.number().int().min(2).max(50).default(12),
    strategy: z.enum(["Competitive", "Balanced", "Collaborative"]).default("Balanced"),
    buyer_config: z.object({
      target_price: num,
      max_budget: num,
      batna_price: num,
      max_delivery_days: num.int(),
      payment_preference: z.string().default("NET_30"),
    }),
    seller_config: z.object({
      ask_price: num,
      min_price: num,
      batna_price: num,
      min_quantity: num.int(),
      payment_terms: z.string().default("NET_30"),
    }),
  })
  .refine(
    (d) => d.buyer_config.target_price <= d.buyer_config.max_budget,
    { path: ["buyer_config", "target_price"], message: "Buyer target must not exceed budget" }
  )
  .refine(
    (d) => d.seller_config.ask_price >= d.seller_config.min_price,
    { path: ["seller_config", "ask_price"], message: "Seller ask price must be at least minimum price" }
  );

const STEPS = [
  "1. Deal",
  "2. Buyer AI",
  "3. Seller AI",
  "4. Strategy",
  "5. Review & Launch",
];

const init: Record<string, string> = {
  buyer: "Acme Logistics",
  seller: "Global Tech Components",
  product: "Enterprise Microprocessors x86",
  category: "IT Hardware",
  quantity: "1000",
  currency: "USD",
  delivery_days: "30",
  max_rounds: "12",
  strategy: "Balanced",
  "buyer_config.target_price": "850",
  "buyer_config.max_budget": "1000",
  "buyer_config.batna_price": "1050",
  "buyer_config.max_delivery_days": "45",
  "buyer_config.payment_preference": "NET_30",
  "seller_config.ask_price": "1200",
  "seller_config.min_price": "900",
  "seller_config.batna_price": "850",
  "seller_config.min_quantity": "500",
  "seller_config.payment_terms": "NET_30",
};

const nest = (flat: Record<string, string>) => {
  const o: Record<string, unknown> = { buyer_config: {}, seller_config: {} };
  for (const [k, v] of Object.entries(flat)) {
    const [a, b] = k.split(".");
    if (b) {
      (o[a] as Record<string, string>)[b] = v;
    } else {
      o[a] = v;
    }
  }
  return o;
};

export default function Wizard() {
  const r = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState(init);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [apiErr, setApiErr] = useState("");
  const [busy, setBusy] = useState(false);

  const check = () => {
    const res = Schema.safeParse(nest(f));
    const e: Record<string, string> = {};
    if (!res.success) {
      for (const i of res.error.issues) {
        e[i.path.join(".")] = i.message;
      }
    }
    return { res, e };
  };

  function next() {
    setErrs({});
    if (step < 4) setStep(step + 1);
  }

  async function launch() {
    const { res, e } = check();
    if (!res.success) {
      setErrs(e);
      return;
    }
    setBusy(true);
    setApiErr("");
    try {
      const d = await api<Deal>("/api/deals", {
        method: "POST",
        body: JSON.stringify(res.data),
      });
      r.push(`/deals/${d.id}`);
    } catch (x) {
      setApiErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="font-mono tracking-widest text-sm text-kaen font-bold">
          NEW AUTONOMOUS NEGOTIATION WIZARD
        </h1>
        <p className="text-xs text-mute font-mono mt-0.5">
          Configure agent limits, bargaining strategies, and deterministic boundaries.
        </p>
      </div>

      <ol className="flex flex-wrap gap-2 mb-6 text-xs font-mono">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`px-3 py-1.5 rounded border transition-colors ${
              i === step
                ? "bg-black text-kaen border-kaen font-bold"
                : i < step
                ? "bg-panel text-neutral-300 border-line"
                : "bg-panel text-mute border-line opacity-60"
            }`}
          >
            {s}
          </li>
        ))}
      </ol>

      <div className="card max-w-2xl border-line">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="label text-xs tracking-wider border-b border-line pb-2">
              STEP 1 — DEAL SPECIFICATIONS
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <label className="block">
                <span className="label">Deal Name / Product</span>
                <input
                  className="input mt-1"
                  value={f.product ?? ""}
                  onChange={(e) => setF({ ...f, product: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Category</span>
                <input
                  className="input mt-1"
                  value={f.category ?? ""}
                  onChange={(e) => setF({ ...f, category: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Quantity</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f.quantity ?? ""}
                  onChange={(e) => setF({ ...f, quantity: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Currency</span>
                <select
                  className="input mt-1"
                  value={f.currency ?? "USD"}
                  onChange={(e) => setF({ ...f, currency: e.target.value })}
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </label>
              <label className="block">
                <span className="label">Target Delivery (Days)</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f.delivery_days ?? ""}
                  onChange={(e) => setF({ ...f, delivery_days: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Max Negotiation Rounds</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f.max_rounds ?? ""}
                  onChange={(e) => setF({ ...f, max_rounds: e.target.value })}
                />
              </label>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="label text-xs tracking-wider border-b border-line pb-2">
              STEP 2 — BUYER AI AGENT CONFIGURATION (PRIVATE)
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <label className="block">
                <span className="label">Buyer Organization Name</span>
                <input
                  className="input mt-1"
                  value={f.buyer ?? ""}
                  onChange={(e) => setF({ ...f, buyer: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Target Price per Unit</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["buyer_config.target_price"] ?? ""}
                  onChange={(e) => setF({ ...f, "buyer_config.target_price": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Maximum Budget (Hard Ceiling)</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["buyer_config.max_budget"] ?? ""}
                  onChange={(e) => setF({ ...f, "buyer_config.max_budget": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">BATNA Price</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["buyer_config.batna_price"] ?? ""}
                  onChange={(e) => setF({ ...f, "buyer_config.batna_price": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Latest Acceptable Delivery (Days)</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["buyer_config.max_delivery_days"] ?? ""}
                  onChange={(e) => setF({ ...f, "buyer_config.max_delivery_days": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Payment Preference</span>
                <select
                  className="input mt-1"
                  value={f["buyer_config.payment_preference"] ?? "NET_30"}
                  onChange={(e) => setF({ ...f, "buyer_config.payment_preference": e.target.value })}
                >
                  <option value="NET_30">NET 30</option>
                  <option value="NET_60">NET 60</option>
                  <option value="NET_15">NET 15</option>
                  <option value="UPFRONT">Upfront</option>
                </select>
              </label>
            </div>
            <p className="text-[10px] text-amber-400 font-mono">
              🔒 Private buyer constraints remain server-side and are NEVER exposed to the seller agent.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="label text-xs tracking-wider border-b border-line pb-2">
              STEP 3 — SELLER AI AGENT CONFIGURATION (PRIVATE)
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              <label className="block">
                <span className="label">Seller Organization Name</span>
                <input
                  className="input mt-1"
                  value={f.seller ?? ""}
                  onChange={(e) => setF({ ...f, seller: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Starting Ask Price</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["seller_config.ask_price"] ?? ""}
                  onChange={(e) => setF({ ...f, "seller_config.ask_price": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Minimum Acceptable Price (Floor)</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["seller_config.min_price"] ?? ""}
                  onChange={(e) => setF({ ...f, "seller_config.min_price": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Seller BATNA Price</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["seller_config.batna_price"] ?? ""}
                  onChange={(e) => setF({ ...f, "seller_config.batna_price": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Minimum Order Quantity</span>
                <input
                  className="input mt-1"
                  type="number"
                  value={f["seller_config.min_quantity"] ?? ""}
                  onChange={(e) => setF({ ...f, "seller_config.min_quantity": e.target.value })}
                />
              </label>
              <label className="block">
                <span className="label">Payment Terms</span>
                <select
                  className="input mt-1"
                  value={f["seller_config.payment_terms"] ?? "NET_30"}
                  onChange={(e) => setF({ ...f, "seller_config.payment_terms": e.target.value })}
                >
                  <option value="NET_30">NET 30</option>
                  <option value="NET_60">NET 60</option>
                  <option value="NET_15">NET 15</option>
                  <option value="UPFRONT">Upfront</option>
                </select>
              </label>
            </div>
            <p className="text-[10px] text-amber-400 font-mono">
              🔒 Private seller limits remain server-side and are NEVER exposed to the buyer agent.
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="label text-xs tracking-wider border-b border-line pb-2">
              STEP 4 — NEGOTIATION STRATEGY
            </h2>
            <div className="space-y-3">
              {[
                ["Competitive", "Aggressive price pursuit; smaller concessions per round."],
                ["Balanced", "Standard concession step size (6%); balances speed and utility."],
                ["Collaborative", "Focuses on rapid convergence and mutual utility optimization."],
              ].map(([stName, desc]) => (
                <label
                  key={stName}
                  className={`flex items-start gap-3 p-3 rounded border cursor-pointer font-mono ${
                    f.strategy === stName
                      ? "bg-black border-kaen text-white"
                      : "bg-ink border-line text-mute hover:text-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="strategy"
                    value={stName}
                    checked={f.strategy === stName}
                    onChange={(e) => setF({ ...f, strategy: e.target.value })}
                    className="mt-1"
                  />
                  <div>
                    <div className="font-bold text-xs">{stName.toUpperCase()}</div>
                    <div className="text-[11px] text-mute">{desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 font-mono text-xs">
            <h2 className="label text-xs tracking-wider border-b border-line pb-2">
              STEP 5 — REVIEW &amp; LAUNCH SUMMARY
            </h2>
            <div className="grid md:grid-cols-2 gap-3 text-neutral-300">
              <div className="p-3 bg-black/50 border border-line rounded">
                <div className="label text-kaen mb-1">BUYER AGENT</div>
                <div>Target: ${f["buyer_config.target_price"]}</div>
                <div>Max Budget: ${f["buyer_config.max_budget"]}</div>
                <div>BATNA: ${f["buyer_config.batna_price"]}</div>
                <div>Max Delivery: {f["buyer_config.max_delivery_days"]} days</div>
              </div>

              <div className="p-3 bg-black/50 border border-line rounded">
                <div className="label text-kaen mb-1">SELLER AGENT</div>
                <div>Ask: ${f["seller_config.ask_price"]}</div>
                <div>Min Price: ${f["seller_config.min_price"]}</div>
                <div>BATNA: ${f["seller_config.batna_price"]}</div>
                <div>Min Qty: {f["seller_config.min_quantity"]} units</div>
              </div>
            </div>

            <div className="p-3 bg-black/50 border border-line rounded space-y-1">
              <div className="label text-kaen mb-1">GOVERNANCE &amp; BOUNDARIES</div>
              <div>✓ Guardrail Engine: ACTIVE (Ceiling/Floor/PII validation)</div>
              <div>✓ Mediator Agent: AUTOMATIC (Activates on stalemate)</div>
              <div>✓ Human Approval: MANDATORY (Required before contract execution)</div>
            </div>

            {Object.values(errs).map((m) => (
              <p role="alert" key={m} className="text-red-400 font-bold">
                ✕ {m}
              </p>
            ))}
            {apiErr && (
              <p role="alert" className="text-red-400 font-bold">
                ✕ {apiErr}
              </p>
            )}
          </div>
        )}

        <div className="flex justify-between pt-4 border-t border-line gap-2">
          <button
            className="btn min-h-[44px] px-4 flex items-center justify-center"
            disabled={step === 0 || busy}
            onClick={() => setStep(step - 1)}
          >
            ← Back
          </button>

          {step < 4 ? (
            <button className="btn min-h-[44px] px-4 flex items-center justify-center font-bold" onClick={next}>
              Next Step →
            </button>
          ) : (
            <button className="btn text-kaen font-bold min-h-[44px] px-5 flex items-center justify-center" disabled={busy} onClick={launch}>
              {busy ? "Starting Negotiation..." : "🚀 START NEGOTIATION"}
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
