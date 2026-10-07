# KAEN Negotiation Engine Architecture

The KAEN Negotiation Engine coordinates multi-round B2B bargaining between AI agents.

## Core Flow
1. **ZOPA Calculation**: Computes Zone of Possible Agreement between Buyer budget ceiling and Seller price floor.
2. **Turn-Based Agent Decisions**:
   - Buyer Agent receives its target price, max budget, BATNA, and opponent's last public price.
   - Seller Agent receives its ask price, min floor, BATNA, and opponent's last public price.
   - Private constraints are strictly isolated and never passed into opponent prompts.
3. **Guardrail Interception**: Every proposed action (price, quantity, delivery days, payment terms) is passed to deterministic code guardrails.
4. **Stalemate Detection**: If price convergence stalls over `stall_rounds`, the Mediator Agent is activated to propose a fair ZOPA split.
5. **Outcome Resolution**:
   - **AGREEMENT_REACHED**: Gap <= 0 or mutually accepted proposal -> Transitions to `AWAITING_HUMAN_APPROVAL`.
   - **NO_DEAL**: No feasible ZOPA overlap or max rounds reached without agreement -> Persists status as `NO_DEAL`.
