# KAEN Operations Console — Visual & UX Architecture

## Aesthetic Specifications
- **Theme**: Near-black background (`#0a0a0a`), white typography, neon green accent (`#76b900`), charcoal panels (`#141414`), thin border grid (`#262626`).
- **Typography**: Monospace tracking for metrics, IDs, statuses, and technical data; clean sans-serif for body.
- **Design System Rules**: Enterprise data-dense layout, no cartoonish elements, no excessive glassmorphism, functional alerts and status indicators.

## Core Screens
1. **Login Page** (`/login`): Authentication with organization branding.
2. **Dashboard** (`/`): Key operations metrics (Active deals, Awaiting human approval, Guardrail blocks, Closed deals).
3. **New Negotiation Wizard** (`/new`): 4-step wizard (Deal Details -> Buyer Agent Config -> Seller Agent Config -> Review & Launch).
4. **Live Negotiation Room** (`/deals/[id]`): Real-time SSE stream of rounds, buyer/seller offers, price gap, ZOPA overlap, and decision timeline.
5. **Outcome & Settlement** (`/deals/[id]/outcome`, `/deals/[id]/settlement`): Detailed breakdown of agreed terms, utility scores, human sign-off button, and contract execution control.
6. **Analytics & History** (`/history`, `/analytics`): Searchable, filterable deal history, CSV exporter, and round distribution visualizations.
7. **Platform & Governance** (`/platform/...`): Infrastructure health, microservices flow, security guarantees, CI/CD status, Admin console, and Profile settings.
