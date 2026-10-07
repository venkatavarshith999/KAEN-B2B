# KAEN API Reference

All endpoints are hosted on the FastAPI backend gateway (`/api/...` or root health endpoints).

## Health Endpoints
- `GET /health`, `GET /api/health` — Returns basic application and database status (`{"status": "ok", "database": "connected"}`).
- `GET /ready`, `GET /api/ready` — Database readiness probe.
- `GET /health/ai`, `GET /api/ai/health` — Provider configuration and connectivity status (`{"provider": "...", "model": "...", "status": "connected"}`). Never exposes API keys.

## Authentication
- `POST /api/auth/register` — Body: `{ email, password, organization }`. Creates organization and initial ADMIN user. Returns session HTTP-only cookie.
- `POST /api/auth/login` — Body: `{ email, password }`. Authenticates user, sets `kaen_session` HTTP-only cookie.
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/session` — Returns current authenticated user claims `{ user_id, org_id, role }`.

## Deals & Negotiations
- `POST /api/deals` — Create deal with buyer & seller configuration. Requires `WRITE_ROLES` (`ADMIN`, `PROCUREMENT_MANAGER`, `BUYER_OPERATOR`).
- `GET /api/deals` — List organization deals (supports `status` and `q` search query params).
- `GET /api/deals/{id}` — Get deal details. Private buyer/seller limits are stripped from public responses.
- `POST /api/deals/{id}/start` — Launches background multi-round negotiation engine job.
- `GET /api/negotiations/{id}/events` — Real-time Server-Sent Events (SSE) stream of audit events and progress.
- `GET /api/negotiations/{id}/guardrails` — List guardrail check and block events for a deal.
- `GET /api/negotiations/{id}/mediator` — Get mediator activation status and proposal history.
- `POST /api/negotiations/{id}/mediator/{action}` — Record user mediator action (`EVALUATE`, `DISMISS`, `ACCEPT`, `COUNTER`, `ESCALATE`).

## Settlement & Contracts
- `POST /api/deals/{id}/approve` — Approve settlement terms. Requires `APPROVE_ROLES` (`ADMIN`, `PROCUREMENT_MANAGER`). Transitions contract to `APPROVED`.
- `POST /api/deals/{id}/contract` — Execute contract. Requires `APPROVE_ROLES`. Blocked unless settlement is `APPROVED`.
- `POST /api/deals/{id}/request-changes` — Request changes on settlement draft. Returns contract state to `DRAFT`.

## Analytics, History & Governance
- `GET /api/deals/{id}/health` — Returns deal health snapshot (price alignment, round efficiency, guardrail blocks, mediator status).
- `GET /api/deals/{id}/market` — Returns benchmark simulated market context.
- `GET /api/analytics` — Organization-wide aggregate negotiation metrics.
- `GET /api/history` — Searchable negotiation history with optional `fmt=csv` export.
- `GET /api/deals/{id}/invocations` — Detailed LLM model invocation telemetry log.
