# Workforce — Agent Rules

All AI agents (TACTIX, KERNEL, SENTINEL) working in this repo follow these rules in addition to their persona mandates. The architecture plan lives in `Workforce Architecture and Tech Stack Plan.md`; implementation stage plans and ADRs live in `docs/`.

## Context first

- Run `pnpm context:rebuild` after structural changes so the Graphify knowledge graph stays current (requires the Graphify CLI — see `docs/dev-setup.md`).
- For cross-file questions ("what calls this", "what depends on that package"), query the Graphify graph instead of re-reading whole files. Read the specific file you are about to edit before editing it.
- Check `docs/adr/` before changing a decision that has an ADR; supersede it with a new ADR, never silently.

## Invariants (break these and the platform fails)

1. **Money is BigInt paise.** Never floats, never rupees in code. Amounts are stored as integers in an append-only, double-entry ledger (ADR 0004).
2. **No booking writes outside `booking.service`.** Overbooking prevention relies on `SELECT … FOR UPDATE` on the shift row inside one transaction, plus a PostgreSQL exclusion constraint. Both must stay the only write path.
3. **Every mutating money endpoint requires an `Idempotency-Key`.** Retries must check provider status before re-applying.
4. **RLS is deny-by-default on every public table** (ADR 0006). A new `CREATE TABLE` in any migration must be paired with `ENABLE ROW LEVEL SECURITY` in the same change. CI fails otherwise.
5. **Prisma migrations are never hand-edited once applied.** PostGIS, RLS, exclusion constraints and `CREATE INDEX CONCURRENTLY` live in `packages/db/sql-migrations/` (ADR 0003) and are applied by `scripts/apply-sql-migrations.mjs`.
6. **No secrets or personal data in logs.** Request IDs only; no bank numbers, no ID documents.
7. **Providers sit behind interfaces** (`PaymentProvider`, `EmailAdapter`, `QueuePort`, auth): modules never import vendor SDKs directly (ADR 0005).

## Verification before reporting done

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Database integration tests (`packages/db/tests/rls.spec.ts`) require `DATABASE_URL` — they run in CI and against a local Postgres; without the variable they skip with an explicit warning.

## Environment

Windows + PowerShell. Node 24 in CI, pnpm 12. Use the scripts in root `package.json`; do not invent ad-hoc commands that bypass the workspace tooling.
