# ADR 0005 — Zero-cost stack, swappable behind interfaces

Date: 2026-12-27 · Status: Accepted

## Context

Development and demos must cost nothing. Free tiers sleep (Render free web
services spin down after ~15 minutes; Supabase free projects pause after a
week idle), block outbound SMTP, and carry no backup guarantees. Real money
and real user data cannot depend on that.

## Decision

- Frontend: Vercel Hobby. API: one Render free web service (Frankfurt, paired
  with the current Supabase eu-west-1 project; both regions move together —
  ideally to India — at the go-live gate). Database, auth, storage: Supabase
  free via the **session pooler** (port 5432; session mode preserves prepared
  statements, so Prisma needs no special configuration).
- Queue: BullMQ on Render free Key Value (`noeviction`, which BullMQ
  requires), processors run inside the API process. **PostgreSQL
  `scheduled_tasks` is the source of truth**: on startup and on a schedule a
  sweeper re-creates any missing jobs; every job is idempotent, so Render
  sleeping loses nothing.
- App email: HTTP API only (Render blocks SMTP); Supabase auth email uses a
  free SMTP provider configured in Supabase.
- Everything vendor-shaped sits behind interfaces: `PaymentProvider`,
  `EmailAdapter`, `QueuePort`, storage and auth. No module imports a vendor
  SDK directly. No Vercel/Render-specific APIs in app code.
- **Gate G5 (before going live, hard):** paid hosting tiers, database backups
  with a tested restore, and no real money on free plans. Free tiers remain
  for development and demos indefinitely.

## Consequences

- Cold starts after idle; acceptable for demos, unacceptable for production —
  hence G5.
- Removed for now: ECS, ALB, ElastiCache, SES, SMS/MSG91/DLT.
