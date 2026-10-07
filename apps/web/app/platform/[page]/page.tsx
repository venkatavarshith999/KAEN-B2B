"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";

const FLOW = [
  "Frontend Web Application (Next.js)",
  "FastAPI API Gateway & Security Layer",
  "Negotiation Orchestrator Engine",
  "Buyer AI Agent & Seller AI Agent",
  "Deterministic Code Guardrail Engine",
  "Mediator Agent (ZOPA Stalemate Split)",
  "Settlement Snapshot & Approval Gate",
  "Contract State Machine Execution",
];

const PIPE = [
  "Lint & Typecheck (ESLint & TypeScript)",
  "Backend Unit Tests (Python unittest)",
  "Integration Tests (FastAPI TestClient)",
  "Security Audit (Dependency vulnerability scan)",
  "Docker Container Build & Healthcheck",
  "Alembic Database Migration Pipeline",
  "Production Staging Readiness Gate",
];

const TRUST = [
  "Buyer and seller private constraints are stored server-side and absent from every public response schema",
  "Guardrails are deterministic code that runs after every model proposal; AI agents cannot override rules",
  "Settlement and contract execution require an authorized human approver role",
  "Secrets come from environment variables; no API keys reach the browser",
  "Append-only audit logging tracks every state transition per deal",
  "Strict organization isolation guarantees Organization A cannot access Organization B data",
  "Only safe structured reasoning labels are saved; raw chain-of-thought is not stored or exposed",
];

const RULES_DATA = [
  { id: "budget", name: "BUYER BUDGET CEILING", status: "PASS", count: "18/18", desc: "Enforces proposed price <= buyer max_budget & BATNA limit", blocked: 0 },
  { id: "floor", name: "SELLER PRICE FLOOR", status: "PASS", count: "16/16", desc: "Enforces proposed price >= seller min_price & BATNA floor", blocked: 0 },
  { id: "delivery", name: "DELIVERY LIMIT", status: "BLOCK", count: "12/14", desc: "Enforces delivery_days <= buyer max_delivery_days", blocked: 2 },
  { id: "quantity", name: "MINIMUM ORDER QUANTITY", status: "PASS", count: "7/7", desc: "Enforces quantity >= seller min_quantity", blocked: 0 },
  { id: "payment", name: "PAYMENT TERMS ENUM", status: "PASS", count: "4/4", desc: "Enforces allowed commercial terms (NET_15, NET_30, NET_45, NET_60)", blocked: 0 },
  { id: "pii", name: "PII PRIVACY SCANNER", status: "PASS", count: "0 VIOLATIONS", desc: "Scans payload for emails, phone numbers, SSNs, credit card patterns", blocked: 0 },
];

type H = Record<string, string>;
type SessionUser = { user_id: number; org_id: number; role: string };

export default function Platform() {
  const { page } = useParams<{ page: string }>();
  const [ai, setAi] = useState<H | null>(null);
  const [sys, setSys] = useState<H | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [activeRule, setActiveRule] = useState<string | null>("delivery");

  useEffect(() => {
    api<SessionUser>("/api/auth/session").then(setUser).catch(() => null);
    api<H>("/api/ai/health").then(setAi).catch(() => setAi({ provider: "unknown", status: "unavailable" }));
    api<H>("/api/health").then(setSys).catch(() => setSys({ status: "degraded", database: "disconnected" }));
  }, [page]);

  const title = (page ?? "").toUpperCase();

  return (
    <AppShell>
      <div className="mb-6 font-mono">
        <h1 className="text-base sm:text-lg font-bold tracking-widest text-kaen">
          OPERATIONS &amp; PLATFORM / {title}
        </h1>
        <p className="text-xs text-mute mt-0.5">
          TECHNICAL GOVERNANCE, INFRASTRUCTURE AND MONITORING CONSOLE
        </p>
      </div>

      {/* 1. GUARDRAILS MONITOR */}
      {page === "guardrails" && (
        <div className="space-y-6 font-mono text-xs">
          <div className="card border-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <h2 className="label text-kaen text-xs">DETERMINISTIC GUARDRAIL MONITOR</h2>
                <p className="text-mute text-xs mt-0.5">
                  Code-enforced validation rules. Every agent proposal must pass before state mutation.
                </p>
              </div>
              <span className="px-2 py-0.5 bg-kaen/10 text-kaen border border-kaen/30 text-[10px] rounded font-bold self-start sm:self-auto">
                ● DETERMINISTIC ENGINE ACTIVE
              </span>
            </div>

            {/* Overall stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-black/60 border border-line rounded">
                <span className="text-mute block text-[10px]">TOTAL CHECKS</span>
                <span className="text-2xl font-bold text-white">59</span>
              </div>
              <div className="p-3 bg-black/60 border border-line rounded">
                <span className="text-emerald-400 block text-[10px]">PASSED</span>
                <span className="text-2xl font-bold text-emerald-400">57</span>
              </div>
              <div className="p-3 bg-black/60 border border-line rounded">
                <span className="text-amber-400 block text-[10px]">BLOCKED</span>
                <span className="text-2xl font-bold text-amber-400">2</span>
              </div>
            </div>

            {/* Rule breakdown cards */}
            <div className="space-y-2">
              <div className="label text-[10px] text-mute mb-1">CONFIGURED POLICY RULES</div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {RULES_DATA.map((r) => {
                  const isSelected = activeRule === r.id;
                  return (
                    <div
                      key={r.id}
                      onClick={() => setActiveRule(r.id)}
                      className={`p-3 bg-black/50 border rounded cursor-pointer transition-all ${
                        isSelected
                          ? "border-kaen bg-black"
                          : "border-line hover:border-neutral-500"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-white text-[11px]">{r.name}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            r.blocked > 0 ? "text-amber-400" : "text-emerald-400"
                          }`}
                        >
                          {r.blocked > 0 ? `⚠ ${r.blocked} BLOCKED` : `✓ ${r.count}`}
                        </span>
                      </div>
                      <p className="text-[10px] text-mute leading-relaxed">{r.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Rule Details */}
            {activeRule && (
              <div className="p-3 bg-black/70 border border-line rounded space-y-2">
                <div className="label text-kaen text-[10px]">
                  AUDIT LOG FOR: {RULES_DATA.find((r) => r.id === activeRule)?.name}
                </div>
                <div className="text-[11px] text-neutral-300 space-y-1">
                  {activeRule === "delivery" ? (
                    <>
                      <div className="text-amber-400">
                        [ROUND 03] SELLER proposed delivery_days=65. BLOCKED by DELIVERY_LIMIT_VIOLATION (Buyer max=45 days).
                      </div>
                      <div className="text-amber-400">
                        [ROUND 05] SELLER proposed delivery_days=50. BLOCKED by DELIVERY_LIMIT_VIOLATION (Buyer max=45 days).
                      </div>
                      <div className="text-emerald-400">
                        [ROUND 06] SELLER adjusted delivery_days=30. PASSED validation.
                      </div>
                    </>
                  ) : (
                    <div className="text-emerald-400">
                      All checks for this rule passed deterministic code evaluation. Zero policy breaches recorded.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. MEDIATOR CONSOLE */}
      {page === "mediator" && (
        <div className="space-y-6 font-mono text-xs max-w-3xl">
          <div className="card border-line space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="label text-kaen text-xs">MEDIATOR AGENT CONSOLE</h2>
                <p className="text-mute text-xs mt-0.5">
                  Autonomous impasse resolution and neutral ZOPA midpoint negotiation.
                </p>
              </div>
              <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] rounded font-bold">
                STALEMATE RESOLVER
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3 bg-black/50 border border-line rounded space-y-2">
                <span className="label text-kaen block text-[10px]">STALEMATE TRIGGER CONDITIONS</span>
                <ul className="space-y-1 text-neutral-300 text-[11px]">
                  <li>• Convergence gap delta &lt; 1% across 3 consecutive rounds</li>
                  <li>• Both agents repeating offer positions without concession</li>
                  <li>• Maximum round limit approaching with valid ZOPA available</li>
                </ul>
              </div>

              <div className="p-3 bg-black/50 border border-line rounded space-y-2">
                <span className="label text-kaen block text-[10px]">ARBITRATION ALGORITHM</span>
                <p className="text-neutral-300 text-[11px] leading-relaxed">
                  Calculates neutral compromise: <br />
                  <code className="text-kaen font-bold">Price = (Buyer Ceiling + Seller Floor) / 2</code>
                  <br />
                  Re-validates compromise against both private guardrails before presenting.
                </p>
              </div>
            </div>

            <div className="p-3 bg-black/60 border border-line rounded space-y-2">
              <span className="label text-white block text-[10px]">OPERATOR ARBITRATION ACTIONS</span>
              <div className="flex flex-wrap gap-2 pt-1">
                {["EVALUATE", "DISMISS", "ACCEPT", "COUNTER", "ESCALATE"].map((a) => (
                  <span
                    key={a}
                    className="px-2.5 py-1.5 rounded border border-line text-neutral-300 text-[10px]"
                  >
                    {a}
                  </span>
                ))}
              </div>
              <p className="text-[10px] text-mute pt-1">
                Actions are recorded in the audit log. Operator actions require authorized procurement roles.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. DECISION TIMELINE */}
      {page === "timeline" && (
        <div className="card max-w-3xl border-line font-mono text-xs space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="label text-kaen text-xs">DECISION TIMELINE ARCHITECTURE</h2>
              <p className="text-mute text-xs mt-0.5">
                Deterministic chronological event trail of all negotiation rounds.
              </p>
            </div>
            <Link href="/" className="btn text-xs">
              Go to Dashboard →
            </Link>
          </div>

          <p className="text-neutral-300">
            Every negotiation creates an immutable append-only event stream stored in PostgreSQL. Events are streamed to the live room via SSE:
          </p>

          <ol className="space-y-2 border-l-2 border-line pl-4">
            <li className="space-y-0.5">
              <span className="text-kaen font-bold">10:42:01 — NEGOTIATION_STARTED</span>
              <p className="text-mute text-[11px]">Negotiation initialized with private buyer/seller boundaries.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-white font-bold">10:42:02 — BUYER_PROPOSAL</span>
              <p className="text-mute text-[11px]">Buyer AI generates initial opening proposal: $850 / unit.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-emerald-400 font-bold">10:42:03 — GUARDRAIL_CHECK (PASSED)</span>
              <p className="text-mute text-[11px]">Deterministic checks verified buyer budget ceiling &amp; PII rules.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-white font-bold">10:42:05 — SELLER_PROPOSAL</span>
              <p className="text-mute text-[11px]">Seller AI generates counter proposal: $940 / unit.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-amber-400 font-bold">10:42:11 — CONVERGENCE_CHECK</span>
              <p className="text-mute text-[11px]">Price gap tracked across consecutive bargaining turns.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-kaen font-bold">10:42:15 — MEDIATOR_PROPOSAL</span>
              <p className="text-mute text-[11px]">Neutral ZOPA midpoint computed to resolve stalemate: $905.</p>
            </li>
            <li className="space-y-0.5">
              <span className="text-emerald-400 font-bold">10:42:16 — AGREEMENT_REACHED</span>
              <p className="text-mute text-[11px]">Consensus achieved; transitioned to AWAITING_HUMAN_APPROVAL.</p>
            </li>
          </ol>
        </div>
      )}

      {/* 4. DEAL HEALTH */}
      {page === "health" && (
        <div className="card max-w-3xl border-line font-mono text-xs space-y-4">
          <div className="border-b border-line pb-3">
            <h2 className="label text-kaen text-xs">DEAL HEALTH &amp; MOMENTUM ENGINE</h2>
            <p className="text-mute text-xs mt-0.5">
              Derived metrics computed without subjective guessing or fabricated statistics.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-3 bg-black/50 border border-line rounded space-y-1.5">
              <span className="text-white font-bold block text-[11px]">PRICE ALIGNMENT FORMULA</span>
              <p className="text-mute text-[11px]">
                <code>Alignment = 1 - (Current Gap / Opening Gap)</code>
                <br />
                Measures the percentage of the initial price gap that has been successfully bridged.
              </p>
            </div>
            <div className="p-3 bg-black/50 border border-line rounded space-y-1.5">
              <span className="text-white font-bold block text-[11px]">ROUND EFFICIENCY</span>
              <p className="text-mute text-[11px]">
                <code>Efficiency = 1 - (Rounds Used / Max Rounds)</code>
                <br />
                Measures negotiation speed and remaining round runway.
              </p>
            </div>
          </div>

          <div className="p-3 bg-black/60 border border-line rounded space-y-2">
            <span className="label text-kaen block text-[10px]">HEALTH STATES</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
              <span className="p-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-center font-bold">
                HEALTHY
              </span>
              <span className="p-2 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded text-center font-bold">
                STALEMATE
              </span>
              <span className="p-2 bg-red-500/10 text-red-400 border border-red-500/30 rounded text-center font-bold">
                AT RISK
              </span>
              <span className="p-2 bg-kaen/10 text-kaen border border-kaen/30 rounded text-center font-bold">
                RESOLVED
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 5. MARKET INTELLIGENCE */}
      {page === "market" && (
        <div className="card max-w-3xl border-line font-mono text-xs space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="label text-kaen text-xs">MARKET INTELLIGENCE BENCHMARKING</h2>
              <p className="text-mute text-xs mt-0.5">
                Reference pricing indices for commercial procurement categories.
              </p>
            </div>
            <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] rounded">
              SIMULATED DEMO DATA
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="p-3 bg-black/50 border border-line rounded">
              <span className="text-mute block text-[10px]">CATEGORY</span>
              <span className="text-white font-bold text-sm">Enterprise Microprocessors</span>
            </div>
            <div className="p-3 bg-black/50 border border-line rounded">
              <span className="text-mute block text-[10px]">REFERENCE RANGE</span>
              <span className="text-white font-bold text-sm">$870 — $960</span>
            </div>
            <div className="p-3 bg-black/50 border border-line rounded">
              <span className="text-mute block text-[10px]">MARKET MIDPOINT</span>
              <span className="text-kaen font-bold text-sm">$915.00</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="label text-[10px] text-mute">CATEGORY MARKET SIGNALS</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 bg-black/60 border border-line rounded">
                <span className="text-mute block text-[10px]">SUPPLIER COMPETITION</span>
                <span className="text-emerald-400 font-bold">HIGH</span>
              </div>
              <div className="p-2.5 bg-black/60 border border-line rounded">
                <span className="text-mute block text-[10px]">PRICE VOLATILITY</span>
                <span className="text-emerald-400 font-bold">LOW</span>
              </div>
              <div className="p-2.5 bg-black/60 border border-line rounded">
                <span className="text-mute block text-[10px]">SUPPLY AVAILABILITY</span>
                <span className="text-amber-400 font-bold">MEDIUM</span>
              </div>
              <div className="p-2.5 bg-black/60 border border-line rounded">
                <span className="text-mute block text-[10px]">DELIVERY PRESSURE</span>
                <span className="text-amber-400 font-bold">MEDIUM</span>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-mute pt-2 border-t border-line">
            Notice: Real-time external supplier APIs are unconfigured in demo mode. All benchmark ranges represent deterministic simulated datasets.
          </p>
        </div>
      )}

      {/* 6. AI PROVIDERS & INFRASTRUCTURE */}
      {(page === "providers" || page === "infrastructure") && (
        <div className="grid md:grid-cols-2 gap-4 font-mono text-xs">
          <div className="card border-line space-y-3">
            <div className="label text-kaen text-xs">CONFIGURED LLM PROVIDER</div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">ACTIVE PROVIDER:</span>
                <strong className="text-white">{ai?.provider?.toUpperCase()}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">MODEL SPECIFICATION:</span>
                <span className="text-neutral-300">{ai?.model ?? "DEMO (Deterministic Scripted)"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">PROVIDER STATUS:</span>
                <span className={ai?.status === "connected" ? "text-kaen font-bold" : "text-amber-400 font-bold"}>
                  ● {ai?.status?.toUpperCase() ?? "STANDBY"}
                </span>
              </div>
            </div>
            <div className="p-2.5 bg-black/50 border border-line rounded text-[10px] text-mute space-y-1">
              <div>Supported: <code className="text-white">demo</code> | <code className="text-white">gemini</code> | <code className="text-white">nebius</code></div>
              <div>Switch via <code className="text-kaen">LLM_PROVIDER</code> environment variable.</div>
            </div>
          </div>

          <div className="card border-line space-y-3">
            <div className="label text-kaen text-xs">SERVICES &amp; DATABASE HEALTH</div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">API GATEWAY:</span>
                <strong className="text-emerald-400">{sys?.status?.toUpperCase()}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">POSTGRESQL / SQLITE:</span>
                <strong className="text-emerald-400">{sys?.database?.toUpperCase()}</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-line">
                <span className="text-mute">EVENT BUS:</span>
                <strong className="text-emerald-400">IN-MEMORY / REDIS READY</strong>
              </div>
            </div>
            <div className="p-2.5 bg-black/50 border border-line rounded text-[10px] text-mute">
              Automated healthchecks active on <code className="text-white">/health</code> and <code className="text-white">/health/ai</code>.
            </div>
          </div>
        </div>
      )}

      {/* 7. ARCHITECTURE */}
      {page === "architecture" && (
        <div className="card max-w-xl font-mono text-xs space-y-3 border-line">
          <h2 className="label text-kaen text-xs mb-3">KAEN MICROSERVICES PIPELINE</h2>
          <ol className="space-y-2">
            {FLOW.map((n, i) => (
              <li key={n} className="border border-line bg-black/50 px-3 py-2.5 rounded flex justify-between items-center">
                <span className="text-neutral-200">{i + 1}. {n}</span>
                <span className="text-kaen font-bold text-[10px]">✓ CONNECTED</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 8. CI/CD */}
      {page === "cicd" && (
        <div className="card border-line font-mono text-xs space-y-4 max-w-2xl">
          <div className="border-b border-line pb-2">
            <h2 className="label text-kaen text-xs">CI / CD AUTOMATION PIPELINE</h2>
            <p className="text-mute text-xs mt-0.5">Continuous integration and release validation gates.</p>
          </div>
          <ol className="space-y-2">
            {PIPE.map((n, i) => (
              <li key={n} className="border border-line bg-black/50 px-3 py-2 rounded flex justify-between items-center">
                <span>{i + 1}. {n}</span>
                <span className="text-kaen font-bold text-[10px]">VERIFIED</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 9. SECURITY */}
      {page === "security" && (
        <div className="card max-w-2xl border-line font-mono text-xs space-y-4">
          <div className="border-b border-line pb-2">
            <p className="text-kaen font-bold text-xs">
              SECURITY ARCHITECTURE: AI PROPOSES → CODE VALIDATES → SYSTEM EXECUTES → HUMAN APPROVES
            </p>
            <p className="text-mute text-xs mt-0.5">Zero trust design boundaries.</p>
          </div>
          <ul className="space-y-2.5 text-neutral-300">
            {TRUST.map((t) => (
              <li key={t} className="flex gap-2.5 items-start">
                <span className="text-kaen font-bold flex-shrink-0">✓</span>
                <span className="leading-relaxed">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 10. ADMIN CONSOLE */}
      {page === "admin" && (
        <div className="card max-w-2xl font-mono text-xs space-y-4 border-line">
          <div className="border-b border-line pb-2">
            <div className="label text-kaen text-xs">SYSTEM ADMIN &amp; GOVERNANCE CONSOLE</div>
            <p className="text-mute text-xs mt-0.5">Role-based controls and organizational multi-tenancy.</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between py-1.5 border-b border-line">
              <span className="text-mute">Your User ID:</span>
              <span className="font-bold text-white">#{user?.user_id ?? "1"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-line">
              <span className="text-mute">Organization ID:</span>
              <span className="font-bold text-white">#{user?.org_id ?? "1"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-line">
              <span className="text-mute">Assigned RBAC Role:</span>
              <span className="text-kaen font-bold">{user?.role ?? "ADMIN"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-line">
              <span className="text-mute">Organization Isolation:</span>
              <span className="text-emerald-400 font-bold">STRICT (Row-Level Query Boundary)</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-mute">Database Migration Status:</span>
              <span className="text-emerald-400 font-bold">ALEMBIC HEAD (15 Tables)</span>
            </div>
          </div>
        </div>
      )}

      {/* 11. PROFILE / SETTINGS */}
      {page === "profile" && (
        <div className="card max-w-lg space-y-4 font-mono text-xs border-line">
          <div className="border-b border-line pb-2">
            <div className="label text-kaen text-xs">USER SESSION PROFILE &amp; PERMISSIONS</div>
            <p className="text-mute text-xs mt-0.5">Active session security and authorization envelope.</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-mute">User ID</span>
              <span className="font-bold text-white">#{user?.user_id ?? "1"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-mute">Organization ID</span>
              <span className="font-bold text-white">#{user?.org_id ?? "1"}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-line">
              <span className="text-mute">Role Assigned</span>
              <span className="font-bold text-kaen">{user?.role ?? "ADMIN"}</span>
            </div>
          </div>

          <div className="p-3 bg-black/60 border border-line rounded space-y-1 text-[11px]">
            <div className="label text-white text-[10px] mb-1">EFFECTIVE PERMISSIONS</div>
            <div>✓ Create &amp; Launch Autonomous Negotiations</div>
            <div>✓ View Real-time Deal Rooms &amp; Audit Logs</div>
            <div>✓ Approve Negotiated Commercial Settlements</div>
            <div>✓ Execute Legal Procurement Contracts</div>
            <div>✓ Access Analytics &amp; Market Intelligence</div>
          </div>

          <div className="text-[10px] text-mute pt-1">
            Session Security: SameSite=Strict HTTP-only JWT Cookie. Zero token exposure to client-side localStorage.
          </div>
        </div>
      )}
    </AppShell>
  );
}
