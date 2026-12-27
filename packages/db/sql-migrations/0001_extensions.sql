-- 0001: PostGIS + btree_gist, installed into a dedicated schema.
--
-- Never install extensions into public (Supabase convention). Supabase projects
-- already ship the `extensions` schema; plain Postgres gets it created here.
-- postgis powers "jobs near me" (Stage 2); btree_gist powers the no-double-
-- booking exclusion constraint (Stage 2).

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
