-- Backup pool opt-in (plan v2 Stage 4): workers explicitly join the pool that
-- managed-staffing replacements pull from. Defaults to false — nobody is
-- enrolled automatically. Column only; the table already has RLS (0005).

ALTER TABLE "worker_profiles" ADD COLUMN "backup_pool" BOOLEAN NOT NULL DEFAULT false;
