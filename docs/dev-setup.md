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
- The queue integration suite (`apps/api/tests/queue.integration.spec.ts`)
  needs **both** `DATABASE_URL` and `REDIS_URL`; without them it skips with a
  printed warning. CI runs it against Postgres + Redis service containers.

## Queue (BullMQ task outbox)

Jobs are rows in `scheduled_tasks` (PostgreSQL is the source of truth);
BullMQ on Redis is only a transient trigger:

- `REDIS_URL` empty → the API boots in **outbox-only mode**: tasks are stored
  and the sweeper triggers them once a backend exists. Everything else works.
- Render injects `REDIS_URL` automatically from the Key Value instance
  (`render.yaml`, `noeviction` as BullMQ requires).
- Local Redis: `docker run -d --name workforce-redis -p 6379:6379 redis:7-alpine`,
  then set `REDIS_URL=redis://localhost:6379`.
- A process sleeping mid-job is covered: `PROCESSING` rows older than the
  10-minute lease are re-enqueued by the sweeper on its next pass.

## Migrations

Two tracks (ADR 0003):

| Track | Owns | Run with |
|---|---|---|
| `packages/db/prisma/migrations/` | plain tables | `pnpm db:migrate:deploy` |
| `packages/db/sql-migrations/` | extensions, RLS, exclusion constraints, `CREATE INDEX CONCURRENTLY` | `pnpm db:sql:apply` |

New table ⇒ new RLS statement in the same change, or CI fails. Never hand-edit
a Prisma migration that has been applied anywhere.

## Graphify context graph

Wired for this repo (all committed): the OpenCode skill
(`.opencode/skills/graphify/`), the session plugin
(`.opencode/plugins/graphify.js`), the MCP server (`opencode.json` →
`graphify-local`), and the graph itself (`graphify-out/graph.json` +
`GRAPH_REPORT.md`).

```powershell
pnpm context:rebuild   # local, deterministic, code-only (no LLM, no cost)
graphify query "how does a booking reach the ledger" --budget 1500
graphify path "QueueService" "HealthService"
```

- Git hooks (`graphify hook install`) rebuild the graph in the background
  after commits, checkouts and merges. Already installed on this machine; a
  fresh clone runs that command once.
- **Including docs and media ("whole context"):** the committed graph is
  code-only by design (deterministic, zero cost). To add the plan doc, ADRs
  and other documents, ask OpenCode to run the graphify skill full build —
  the agent model does the document pass — or configure Ollama locally
  (`uv tool install "graphifyy[ollama]"`, then `graphify extract . --backend
  ollama`) for a fully offline loop. Re-run after doc changes.
- `graphify-out/` is partially committed: `graph.json` and `GRAPH_REPORT.md`
  travel with the repo (with a merge driver); caches and the HTML view stay
  local.

## Deployment (zero-cost tier)

**Vercel, three projects, one domain** (ADR 0007). Import each app from this
one repository with its Root Directory set:

| Project | Root directory | Environment variables |
|---|---|---|
| web (owns the domain) | `apps/web` | `API_URL` = api project URL, `WORKER_URL` = worker project URL |
| worker (zone at `/work`) | `apps/worker` | none — it calls `/api/v1/...` same-origin |
| api (NestJS, internal) | `apps/api` | `DATABASE_URL` (Supabase session pooler); `REDIS_URL` optional (outbox-only without it) |

Order: import **api** and **worker** first, copy their `*.vercel.app` URLs into
the web project's `API_URL` / `WORKER_URL` env vars, then import **web** and
attach the domain — the zone rewrites compile from those env vars at build
time. The api keeps its `/api/v1` global prefix across the rewrite, so the
public health URL is `/api/v1/health`.

Notes:

- No root `vercel.json` exists on purpose: multi-zone deployment is three
  separate projects; the routing lives in `apps/web/next.config.ts`.
- The worker app builds with `basePath: "/work"`; its manifest, start_url,
  scope and service worker all live under `/work`.
- Local dev: each `pnpm dev` instance runs on its own port (web :3000,
  worker :3100, api :4000) — no rewrites needed locally.
- `render.yaml` remains in the repo as the Stage-3/G5 path back to a
  long-running API host with internal Redis for the queue.
- Gate G5 (docs/adr/0005) upgrades to paid plans before real money.
