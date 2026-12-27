-- 0004: deny-by-default RLS for the queue outbox table (ADR 0006).

ALTER TABLE public.scheduled_tasks ENABLE ROW LEVEL SECURITY;
