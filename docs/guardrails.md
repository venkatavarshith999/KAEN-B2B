# KAEN Guardrail Engine

The Guardrail Engine provides deterministic, non-bypassable policy validation on every AI proposal.

## Rules Enforced
1. **BUYER_CEILING_VIOLATION**: Rejects buyer price proposals exceeding `min(max_budget, batna_price)`.
2. **SELLER_PRICE_FLOOR_VIOLATION**: Rejects seller price proposals below `max(min_price, batna_price)`.
3. **DELIVERY_LIMIT_VIOLATION**: Rejects delivery times exceeding buyer maximum delivery days.
4. **MIN_QUANTITY_VIOLATION**: Rejects quantities below seller minimum order quantity.
5. **PRIVACY_PAYLOAD_POLICY:PII_DETECTED**: Scans proposal text for emails, phone numbers, SSNs, and credit cards using regex patterns.
6. **SCHEMA_VALIDATION**: Enforces schema strictness for actions (`MAKE_OFFER`, `COUNTER`, `ACCEPT`, `REJECT`) and payment terms (`NET_15`, `NET_30`, `NET_45`, `NET_60`, `UPFRONT`).

## Execution Guarantee
Guardrails are written purely in Python standard library code. AI agents cannot bypass or alter guardrail checks. If a proposal is blocked (`BLOCK`), the system records a `GUARDRAIL` audit event and retains the agent's previous valid proposal.
