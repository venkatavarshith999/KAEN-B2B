# Contract lifecycle
`PENDING_APPROVAL` (set at agreement) -> `APPROVED` (named human) -> `EXECUTED`. `Request changes` returns it to `DRAFT`; `CANCELLED` is available via the engine. Execution from any state other than `APPROVED` raises and is rejected with HTTP 409. Every transition is an audit event.
