# KAEN Mediator Agent

The Mediator Agent handles stalemates when buyer and seller AI proposals fail to converge after consecutive rounds.

## Triggering Condition
Activated when price convergence gap changes by less than 1% over `stall_rounds` (default 3 rounds) or when maximum rounds are reached while a valid ZOPA exists.

## Mediator Logic
1. Reads ZOPA parameters (Buyer ceiling and Seller floor).
2. Proposes a neutral midpoint price: `price = (buyer_ceiling + seller_floor) / 2`.
3. Passes the proposal through Guardrail Engine checks for both buyer and seller.
4. If approved by guardrails, logs `MEDIATOR_PROPOSAL` and closes negotiation into `AWAITING_HUMAN_APPROVAL`.
5. User operators can review mediator events in the UI and record governance actions (`EVALUATE`, `DISMISS`, `ACCEPT`, `COUNTER`, `ESCALATE`).
