# KAEN Settlement Lifecycle

When a negotiation converges, the system creates a immutable `SettlementRecord`.

## Settlement Fields
- Agreed Price
- Quantity
- Delivery Days
- Payment Terms
- Warranty Months (optional)
- Buyer & Seller Utility scores (0.0 to 1.0 based on initial targets and ceilings)
- Approver User ID & Approval Timestamp

## Governance Requirements
- Settlement status is initialized as `PENDING_APPROVAL`.
- Human approval is mandatory. AI agents cannot approve their own settlements.
- Only users with `APPROVE_ROLES` (`ADMIN` or `PROCUREMENT_MANAGER`) can approve a settlement via `POST /api/deals/{id}/approve`.
- If an approver requests changes (`POST /api/deals/{id}/request-changes`), the contract returns to `DRAFT` status and execution is blocked.
