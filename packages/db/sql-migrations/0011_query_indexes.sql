-- 0011: indexes for lookups that had none.
-- jobs.business_id: the business "my jobs" list. payouts.booking_id: the
-- payout sweep and per-booking checks. Both tables are small, so a plain
-- CREATE INDEX is fine; use CONCURRENTLY (one statement per file) once large.

CREATE INDEX IF NOT EXISTS jobs_business_id_idx ON public.jobs (business_id);
CREATE INDEX IF NOT EXISTS payouts_booking_id_idx ON public.payouts (booking_id);
