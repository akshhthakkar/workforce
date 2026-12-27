-- 0002: deny-by-default row level security (ADR 0006).
--
-- No permissive policies are created. The API connects as the table owner,
-- which bypasses RLS; every other role (anon, authenticated, any leaked key)
-- gets zero rows. New tables must add their own ENABLE ROW LEVEL SECURITY
-- statement in the same change that creates them — CI enforces this via
-- listTablesWithoutRls().

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
