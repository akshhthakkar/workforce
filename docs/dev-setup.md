# Development setup (Windows)

## Prerequisites

- **Node 24** (`.node-version`; Node >= 22 works). Local Node 26 is fine.
- **pnpm 12** — if missing: `npm install -g pnpm@12.31.0`
- **Docker Desktop** (optional) — only needed for a local Postgres. Tests can
  run against the Supabase project instead (see below).
- **Graphify CLI** (optional, recommended) — the shared context layer for AI
  agents: `uv tool install "graphifyy[sql]"` (or `pip install "graphifyy[sql]"`).

## Environment

Copy `.env.example` to `.env` and set `DATABASE_URL`.

> **Password encoding rule:** if the database password contains special
> characters — the current one contains `@` — it MUST be percent-encoded
> inside the URL (`@` → `%40`). A raw `@` in the password silently breaks URL
> parsing. `.env` is gitignored; credentials never go in committed files.

Two database options:

1. **Supabase (zero setup)** — use the project's session pooler connection
   string (port 5432). Session mode preserves prepared statements, so Prisma
   needs no special flags.
2. **Local Postgres (offline work)** — `docker run -d --name workforce-pg -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=workforce postgis/postgis:16-3.5`

## First run

```powershell
pnpm install
pnpm db:migrate:deploy      # Prisma tables
pnpm db:sql:apply            # extensions + RLS (the raw SQL track)
pnpm --filter @workforce/db generate   # Prisma client for IDE intellisense

pnpm dev        # API on :4000, web on :3000, worker app on :3100
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

The root `.env` is picked up automatically by the API, the migration scripts
and the database tests — no per-package `.env` files, no duplication.

## Tests

- Unit tests run everywhere: `pnpm test`.
- The RLS integration suite (`packages/db/tests/rls.spec.ts`) runs when
  `DATABASE_URL` is set (it self-applies migrations first) and **skips with a
  printed warning otherwise** — it always runs in CI against a PostGIS service
  container. If it skips locally, that is not a pass; point it at a database.

## Migrations

Two tracks (ADR 0003):

| Track | Owns | Run with |
|---|---|---|
| `packages/db/prisma/migrations/` | plain tables | `pnpm db:migrate:deploy` |
| `packages/db/sql-migrations/` | extensions, RLS, exclusion constraints, `CREATE INDEX CONCURRENTLY` | `pnpm db:sql:apply` |

New table ⇒ new RLS statement in the same change, or CI fails. Never hand-edit
a Prisma migration that has been applied anywhere.

## Graphify context graph

```powershell
pnpm context:rebuild   # parses code + SQL locally (no LLM, no cost)
```

Run after structural changes. Agents query the graph instead of re-reading
files; see AGENTS.md. Outputs (`graphify-out/`) are gitignored.

## Deployment (zero-cost tier)

- `render.yaml` defines the API web service + Key Value instance
  (`noeviction`, required by BullMQ).
- Vercel projects for `apps/web` and `apps/worker` (root directory per app).
- Custom domains from day one so cookies can stay `SameSite=Lax`.
- Gate G5 (docs/adr/0005) upgrades to paid plans before real money.
