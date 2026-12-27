# ADR 0004 — Money invariants

Date: 2026-12-27 · Status: Accepted (in force from Stage 0; enforced in code from Stage 3)

## Context

The platform moves worker wages. Mistakes here are legal exposure, not bugs.

## Decision

1. **Amounts are BigInt paise.** Never floats, never rupees in code. Every
   amount boundary (DTO, ledger entry, provider adapter) validates integers.
2. **Append-only double-entry ledger.** Corrections are new compensating
   entries; UPDATE and DELETE are rejected by database triggers.
3. **Idempotency keys on every mutating money endpoint.** Retries check the
   provider's status before re-applying anything.
4. **Separate states.** Booking, attendance and payout states are independent;
   "work done" never implies "money received".
5. **Bank details live with the payment partner**, not our database. Payout
   setup (Stage 3) creates a partner fund account with penny-drop validation;
   bank changes require fresh verification and audit.

## Consequences

- TypeScript BigInt plus a lint ban on float arithmetic in money paths.
- The ledger survives DPDP erasure requests: personal fields anonymize,
   financial entries are retained (statutory books).
