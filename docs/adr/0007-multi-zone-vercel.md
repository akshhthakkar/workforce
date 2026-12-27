# ADR 0007 — Multi-zone Vercel deployment (supersedes the API-hosting part of ADR 0005)

Date: 2026-12-27 · Status: Accepted

## Context

ADR 0005 placed the API on Render (long-running process next to the internal
Render Key Value). During the zero-cost development/demo phase we deploy
everything on Vercel instead, as three independent projects on one domain —
chosen by Aksh — because it needs no second platform and no Render setup to
get a working demo today.

## Decision

- **web** (primary project, owns the domain) — everything not matched below.
- **api** (project, NestJS preset, `apps/api/vercel.json` build command) —
  reached through the web app's rewrite `/api/:path*` → `${API_URL}/api/:path*`;
  its `/api/v1` global prefix is preserved end to end.
- **worker** (project, Next.js zone) — `basePath: "/work"`, manifest, start_url,
  scope and service worker all under `/work`; the web app rewrites
  `/work/:path*` → `${WORKER_URL}/work/:path*`. Cross-app links use plain
  `<a>` tags, not `next/link`.
- The worker calls `/api/v1/...` same-origin from the domain root — `fetch`
  never adds basePath — so the zone needs no API URL of its own.

## Consequences

- **The queue runs outbox-only on Vercel**: Render Key Value is internal to
  Render, so `REDIS_URL` stays unset (or points at a public Redis such as
  Upstash free tier). Tasks accumulate in `scheduled_tasks` and trigger when a
  reachable Redis exists — by design (ADR 0005's outbox pattern).
- Before Stage 3 payouts, gate G5 stands: a long-running host (Render) takes
  the API and queue workers back, or a public Redis plus a scheduled trigger
  covers job processing. No real money on free-tier functions.
- Supabase stays the database regardless of where the API runs.
