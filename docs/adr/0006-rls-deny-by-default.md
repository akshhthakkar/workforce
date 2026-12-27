# ADR 0006 — RLS deny-by-default on every public table

Date: 2026-12-27 · Status: Accepted

## Context

Supabase exposes every table in `public` through PostgREST with the `anon`
and `authenticated` roles. Relying only on the API for authorization means a
single leaked key or misconfigured client exposes everything.

## Decision

- Every table in `public` gets `ENABLE ROW LEVEL SECURITY` with **no
  permissive policies** — deny by default.
- The API connects as the table owner, which bypasses RLS by design; every
  other role sees zero rows. `FORCE ROW LEVEL SECURITY` is deliberately NOT
  used: it would lock the API out.
- A new `CREATE TABLE` must ship with its RLS statement in the same change.
  CI enforces this: `packages/db/tests/rls.spec.ts` fails the build when
  `listTablesWithoutRls()` returns any public table.
- Storage buckets stay private; signed URLs are issued by the API after
  ownership checks, and every document view is logged.

## Consequences

- Defense in depth: application guards in NestJS plus database-level deny.
- When client-side `supabase-js` needs direct reads (Stage 1+ evaluation),
  per-table policies get added explicitly, never by weakening the default.
