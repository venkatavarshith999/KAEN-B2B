# KAEN — High-Level Architecture

## Overview
KAEN is an autonomous B2B procurement negotiation platform designed around the core principle:
> **AI negotiates. Software validates. Humans remain in control.**

```
Buyer User
    │
    ▼
Buyer AI Agent
    │
    ▼
Multi-Round Negotiation Engine ◄──► Seller AI Agent ◄── Seller User
    │
    ▼
Deterministic Guardrail Engine (Price ceiling, floor, BATNA, delivery, min qty, PII)
    │
    ▼
Mediator Agent (Stalemate / ZOPA split)
    │
    ▼
Agreement OR No Deal
    │
    ▼
Settlement (JSON snapshot + concessions)
    │
    ▼
Human Approval (Named approver required)
    │
    ▼
Contract State Machine (DRAFT -> PENDING_APPROVAL -> APPROVED -> EXECUTED)
```

## System Components
1. **Frontend**: Next.js 14 App Router, TypeScript, Tailwind CSS, TanStack Query pattern, Zod validation, Lucide icons, SSE event stream listener.
2. **Backend**: FastAPI API Gateway, Pydantic schemas, SQLAlchemy ORM, Alembic migrations, PostgreSQL storage.
3. **AI Layer**: Provider abstraction interface (`LLMProvider`) supporting `DemoProvider` (scripted simulation), `GeminiProvider` (Google Gemini API), and `NebiusTokenFactoryProvider` (Nebius Token Factory / NVIDIA Nemotron models). Switching providers requires only changing `LLM_PROVIDER` in environment configuration.
4. **Security & Governance**: HTTP-only SameSite JWT cookies, PBKDF2 password hashing, RBAC, strict Organization isolation, deterministic code guardrails, and mandatory human authorization before contract execution.
