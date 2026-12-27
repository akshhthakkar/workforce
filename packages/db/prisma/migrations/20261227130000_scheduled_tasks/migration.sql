-- Stage 0: scheduled task outbox (ADR 0005). PostgreSQL is the source of
-- truth for jobs; Redis/BullMQ is a transient trigger, re-created by the
-- sweeper whenever it goes missing. Hand-seeded like the Stage 0 baseline;
-- see docs/adr/0003-raw-sql-migrations.md before touching this file.

CREATE TYPE "scheduled_task_status" AS ENUM ('PENDING', 'PROCESSING', 'DONE', 'FAILED');

CREATE TABLE "scheduled_tasks" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "task_type" TEXT NOT NULL,
    "ref_id" TEXT,
    "payload" JSONB NOT NULL,
    "run_after" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "scheduled_task_status" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "scheduled_tasks_task_type_ref_id_key" ON "scheduled_tasks"("task_type", "ref_id");
CREATE INDEX "scheduled_tasks_status_run_after_idx" ON "scheduled_tasks"("status", "run_after");
