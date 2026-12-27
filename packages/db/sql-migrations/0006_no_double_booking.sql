-- 0006: the SQL Prisma cannot express (ADR 0003).
--
-- 1. PostGIS "jobs near me": a geography point generated from the decimal
--    lat/lng columns (Prisma never needs to know PostGIS exists) plus the
--    GiST index that makes ST_DWithin searches fast.
-- 2. The no-double-booking exclusion constraint (plan invariant #2): one
--    worker can never hold two overlapping CONFIRMED/CHECKED_IN bookings,
--    enforced by the database, not by application discipline. The range is
--    generated from the denormalized shift times so the constraint needs
--    no application cooperation. Requires btree_gist from 0001.

ALTER TABLE "jobs"
    ADD COLUMN "venue_point" geography(Point, 4326)
    GENERATED ALWAYS AS (
        ST_SetSRID(ST_MakePoint("venue_lng", "venue_lat"), 4326)::geography
    ) STORED;

CREATE INDEX "jobs_venue_point_idx" ON "jobs" USING GIST ("venue_point");

ALTER TABLE "bookings"
    ADD COLUMN "shift_range" tstzrange
    GENERATED ALWAYS AS (tstzrange("shift_start", "shift_end")) STORED;

ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_no_overlapping_confirmed_shifts"
    EXCLUDE USING GIST (
        "worker_user_id" WITH =,
        "shift_range" WITH &&
    )
    WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));
