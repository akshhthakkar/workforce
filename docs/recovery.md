# Backup, restore and rollback

**No backups are guaranteed today.** The free tiers in use carry none (ADR 0005),
and gate G5 (paid plans plus a tested restore) stands before real money.

## Manual backup

Needs the PostgreSQL client tools. Use the session pooler URL (port 5432).

```powershell
pg_dump $env:DATABASE_URL --format=custom --no-owner --schema=public --schema=workforce_meta --file="workforce-$(Get-Date -Format yyyyMMdd-HHmm).dump"
```

The dump holds personal data. Keep it off shared drives and out of the repository.
Supabase `auth` users are not in it.

## Restore test

Restore into a new, empty database, never over the live one.

```powershell
psql $env:RESTORE_URL -c "CREATE SCHEMA IF NOT EXISTS extensions; CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions; CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;"
pg_restore --dbname=$env:RESTORE_URL --no-owner --clean --if-exists <file>.dump
```

Then point `DATABASE_URL` at it and run `pnpm --filter @workforce/db test`
(row level security) and check row counts for `bookings` and `ledger_entries`.
A backup that has never been restored is not a backup.

## Rolling back a release

- Code: redeploy the previous deployment in Vercel, or `git revert` and push.
- Database: migrations are forward-only. `0011_query_indexes.sql` only adds two
  indexes and is safe to leave in place with older code.
- Money: ledger entries cannot be edited or deleted. Correct a wrong entry by
  posting a compensating one.

## Operating notes

- Without `REDIS_URL`, scheduled tasks run only when `GET
  /api/v1/internal/tasks/run` is called with `Authorization: Bearer
  <CRON_SECRET>`. Vercel Cron does this daily (`apps/api/vercel.json`), so a
  reminder can be up to a day late. For timely delivery set `REDIS_URL` or call
  the endpoint more often.
- Watch `scheduled_tasks` for `FAILED` rows.
- A verified sign-in token is cached for 30 seconds, so a revoked session can
  keep working that long.
