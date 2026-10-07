# KAEN — Autonomous B2B Procurement Negotiation Platform

> **"AI THAT NEGOTIATES. DEALS THAT DELIVER."**  
> *Core Principle: AI Proposes → Code Validates → System Executes → Human Approves*

KAEN is an autonomous B2B procurement negotiation operations console designed to eliminate the weeks-long manual friction in procurement bargaining across price, quantity, delivery timelines, payment terms, and warranty coverage.

---

## 1. System Architecture

```
                    ┌────────────────────────────────────────┐
                    │          KAEN Web Console              │
                    │   (Next.js 14, React, Tailwind, SSE)   │
                    └───────────────────┬────────────────────┘
                                        │ HTTPS / SSE
                                        ▼
                    ┌────────────────────────────────────────┐
                    │          FastAPI Gateway API           │
                    │   (Auth, RBAC, Org Boundary, SSE)      │
                    └───────────────────┬────────────────────┘
                                        │
           ┌────────────────────────────┼───────────────────────────┐
           ▼                            ▼                           ▼
┌────────────────────┐       ┌────────────────────┐      ┌────────────────────┐
│   Buyer AI Agent   │◄─────►│ Negotiation Engine │◄────►│  Seller AI Agent   │
│ (Private Budget)   │       │   Orchestration    │      │  (Private Floor)   │
└────────────────────┘       └──────────┬─────────┘      └────────────────────┘
                                        │
                                        ▼
                             ┌────────────────────┐
                             │ Code Guardrails    │
                             │ (Deterministic)    │
                             └──────────┬─────────┘
                                        │ (If Stalemate)
                                        ▼
                             ┌────────────────────┐
                             │   Mediator Agent   │
                             │ (ZOPA Midpoint)    │
                             └──────────┬─────────┘
                                        │
                                        ▼
                             ┌────────────────────┐
                             │ Human Approval     │
                             │ (Mandatory Gate)   │
                             └──────────┬─────────┘
                                        │
                                        ▼
                             ┌────────────────────┐
                             │ Contract Execution │
                             │ & Audit Log Store  │
                             └────────────────────┘
```

---

## 2. Technical Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod, Lucide icons.
- **Backend**: Python 3.12, FastAPI, Pydantic, SQLAlchemy ORM, Alembic migrations.
- **Database**: PostgreSQL (Production) / SQLite (Dev & Test), 15 normalized relational tables.
- **Real-Time Streaming**: Server-Sent Events (SSE) with progressive turn-by-turn event emission.
- **Security**: SameSite=Strict HTTP-only session JWT cookies, PBKDF2 password hashing, RBAC authorization, strict tenant organization isolation.
- **AI Providers**: Abstracted `LLMProvider` interface with `DemoProvider`, `GeminiProvider`, and `NebiusTokenFactoryProvider`.

---

## 3. Responsive Web Architecture

KAEN is designed for enterprise desktop operations while maintaining touch compliance across all mobile and tablet viewports:

| Viewport | Layout Strategy |
|---|---|
| **Desktop ($\ge$ 1280px)** | 3-column live room console: Buyer AI (Left) \| Timeline & Guardrails (Center) \| Seller AI & Deal Health (Right). Full persistent sidebar navigation. |
| **Tablet (768px – 1024px)** | Adaptive fluid columns, collapsible cards, responsive tables with horizontal container scrolling. |
| **Mobile (360px – 640px)** | Slide-out hamburger navigation drawer. Single-column vertical stack in Live Room: Buyer AI $\to$ Timeline $\to$ Seller AI $\to$ Deal Health $\to$ ZOPA. Touch targets $\ge$ 44px. |

---

## 4. Canonical Enterprise Demo Scenarios

1. **KAEN-1001 — Scenario A (AGREEMENT & EXECUTED)**:
   - Product: Enterprise Microprocessors x86
   - Buyer: Acme Logistics (Target: $850, Max Budget: $1,000, BATNA: $1,050)
   - Seller: Global Components (Ask: $1,200, Min Floor: $900, BATNA: $850)
   - Feasible ZOPA: $900 – $1,000. Resolves at consensus $\to$ Human Approved $\to$ Contract Executed.

2. **KAEN-1002 — Cloud Infrastructure (MEDIATOR INTERVENTION)**:
   - Product: Cloud Infrastructure Enterprise Tier
   - Resolves with neutral ZOPA split by Mediator Agent $\to$ Awaiting Human Approval.

3. **KAEN-1003 — Scenario B (NO DEAL)**:
   - Product: Logistics & Freight Services
   - Buyer Ceiling: $70 \| Seller Floor: $100 (Negative overlap).
   - Concludes gracefully with `NO_DEAL` without forcing an invalid contract.

4. **KAEN-1004 — Scenario C (DRAFT)**:
   - Product: Industrial Components & Actuators
   - Unstarted draft ready for live demonstration launch.

---

## 5. Verification Status

| Component | Verification Method | Status | Notes |
|---|---|---|---|
| **Domain Logic & ZOPA** | `tests/test_core.py` | `PASS` | Guardrail bounds, ceiling, floor, PII checks |
| **FastAPI API & RBAC** | `tests/test_api.py` | `PASS` | 4 roles, org isolation, contract protection |
| **Backend Suite (33/33)** | `python -m unittest discover tests` | `PASS` | All 33 unit and integration tests pass |
| **Database Migrations** | `alembic upgrade head` | `PASS` | 15 normalized relational tables |
| **Frontend Typecheck** | `npm run typecheck` | `PASS` | TypeScript compilation clean (0 errors) |
| **Frontend Linting** | `npm run lint` | `PASS` | Next.js ESLint clean (0 warnings) |
| **Frontend Build** | `npm run build` | `PASS` | All 9 routes statically optimized and verified |
| **End-to-End Playwright** | Headless browser | `NOT RUN` | Playwright binaries not pre-installed in sandbox |
| **External LLM Cloud** | Provider Healthcheck | `NOT CONFIGURED` | Defaulted to deterministic `DemoProvider` |

---

## 6. Local Quickstart

### 1. Backend Service
```powershell
cd services/api
$env:JWT_SECRET="kaen_secret_key_for_development_testing_12345"
$env:LLM_PROVIDER="demo"
$env:DATABASE_URL="sqlite:///kaen_dev.db"
$env:CORS_ORIGINS="http://localhost:3000"
$env:SEED_ADMIN_PASSWORD="admin_password123"
python -m uvicorn kaen.app:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend Application
```powershell
cd apps/web
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 7. Demo Accounts

All pre-seeded demo accounts share the password: `admin_password123`

- **Admin**: `admin@kaen.dev`
- **Procurement Manager**: `pm@kaen.dev`
- **Buyer Operator**: `buyer@kaen.dev`
- **Viewer**: `viewer@kaen.dev`
