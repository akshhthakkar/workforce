# ADR 0008 — Attendance and the append-only double-entry ledger (Stage 3)

Date: 2026-12-27 · Status: Accepted

## Attendance

- Per-shift rotating check-in codes: `shifts.check_in_code` (text, null until the
  job is approved — generated at moderation, visible to supervisors and ops
  only). Workers check in with the code; check-out completes the record.
- `attendance_records` reference the booking (unique per booking) with its own
  status machine: CHECKED_IN → COMPLETED | NO_SHOW | DISPUTED. Work done never
  implies money received (plan invariant #6).
- Corrections are audited PATCHes (note required); approvals record the
  approver.
- Employer silence: checking in enqueues an `attendance.auto_review` task via
  the queue outbox (QUEUE_PORT), running after the shift plus a grace period.
  If nobody has approved by then, the handler flags the record for ops review
  and records the audit trail — undisputed earnings still flow on time.

## Money

- **Ledger**: single-row double-entry — every `ledger_entries` row is one
  balanced transfer (debit account, credit account, one paise amount, one
  idempotency key, one reference). Balanced by construction; UPDATE and DELETE
  are rejected by database triggers (append-only, ADR 0004).
- **Accounts** (by name): `business_escrow:<businessProfileId>`,
  `platform_revenue`, `worker_payable:<workerUserId>`, `provider_clearing`,
  `tax_payable`, `refunds`. Account rows are created lazily via upsert.
- **Flow**: business funds a payment intent → provider webhook confirms →
  debit `provider_clearing`, credit `business_escrow` (funding) and the
  platform fee moves escrow → `platform_revenue` on the same idempotency key
  chain. Completed approved attendance accrues `business_escrow` →
  `worker_payable`. Payouts move `worker_payable` → `provider_clearing`.
- **Provider**: `PaymentProvider` interface; the Razorpay Route adapter is
  the first implementation. Credentials are optional env — without them the
  payments endpoints answer `503 PAYMENTS_NOT_CONFIGURED` (the Supabase
  pattern) and nothing else degrades. Webhooks verify the HMAC signature with
  the raw body, dedupe on the provider event id via the ledger idempotency
  key, and check provider status before any retry (plan invariant #3).
- **Bank details live with the payment partner** (ADR 0004): payouts create a
  partner fund account; our database never stores bank numbers.
- Gate G2 (payment partner + CA sign-off) blocks real transactions, not code.

## Proven by tests

- A replayed webhook (same event id) produces exactly one ledger entry.
- A disputed attendance blocks payout accrual; resolution releases it.
- UPDATE and DELETE on `ledger_entries` are rejected by the database.
- Wrong check-in codes are rejected; the auto-review outbox task fires.
