-- 0003: RLS on Prisma's migration bookkeeping table.
--
-- `prisma migrate deploy` creates _prisma_migrations in public without RLS.
-- The deny-by-default invariant (ADR 0006) covers every public table,
-- including this one. IF EXISTS keeps the file safe on a database where the
-- raw SQL track runs before the first Prisma migration.

ALTER TABLE IF EXISTS public._prisma_migrations ENABLE ROW LEVEL SECURITY;
