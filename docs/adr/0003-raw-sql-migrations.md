# ADR 0003 — Raw SQL migrations alongside Prisma Migrate

Date: 2026-12-27 · Status: Accepted

## Context

Prisma Migrate cannot express several things the platform depends on:
PostGIS extensions, `EXCLUDE USING gist` constraints (no double-booking),
row level security statements, and `CREATE INDEX CONCURRENTLY`. All of these
are invariants from the architecture plan, not nice-to-haves.

## Decision

Two migration tracks under `packages/db`:

1. `prisma/migrations/` — Prisma Migrate owns plain tables (snake_case via
   `@map`, integer identity primary keys). Generated migrations are never
   hand-edited once applied to any database.
2. `sql-migrations/` — applied by `scripts/apply-sql-migrations.mjs`:
   immutable, zero-padded ordered files for extensions, RLS, exclusion
   constraints and concurrent index builds. Runs statements via the simple
   query protocol (no wrapping transaction) so `CREATE INDEX CONCURRENTLY`
   works. Tracks applied files in `workforce_meta.sql_migrations`.

Both commands run in CI (`db:migrate:deploy`, then `db:sql:apply`) before the
database tests. The Stage 0 baseline Prisma migration was hand-seeded so
`migrate deploy` can bootstrap a fresh database without a shadow database.

## Consequences

- Every schema change touches exactly one track, never both.
- New tables pair with an RLS statement in `sql-migrations/` in the same
  change — CI fails otherwise (`tests/rls.spec.ts`).
- The first `prisma migrate dev` against a live database should be checked for
  drift against the hand-seeded baseline.
