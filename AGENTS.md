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
8. **The queue is an outbox.** Every job is a row in `scheduled_tasks` — PostgreSQL is the source of truth, Redis/BullMQ only a transient trigger the sweeper re-creates. Jobs are idempotent (claim-then-execute). Never store business state only in Redis, and never schedule a task type without registering its handler at boot.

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

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
