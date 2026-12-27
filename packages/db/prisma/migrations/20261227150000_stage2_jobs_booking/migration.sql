-- Stage 2: the domain core. Hand-seeded; see ADR 0003 before touching.
-- The PostGIS venue_point column and the no-double-booking exclusion
-- constraint live in sql-migrations/0006 (the raw SQL track), NOT here.

CREATE TYPE "job_status" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED');

CREATE TABLE "jobs" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "business_id" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "venue_name" TEXT NOT NULL,
    "venue_area" TEXT NOT NULL,
    "venue_lat" DECIMAL(9, 6) NOT NULL,
    "venue_lng" DECIMAL(9, 6) NOT NULL,
    "pay_paise_per_hour" BIGINT NOT NULL,
    "status" "job_status" NOT NULL DEFAULT 'SUBMITTED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "jobs_status_idx" ON "jobs"("status");
ALTER TABLE "jobs"
    ADD CONSTRAINT "jobs_business_id_fkey"
    FOREIGN KEY ("business_id") REFERENCES "business_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "shifts" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "job_id" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "slots_total" INTEGER NOT NULL DEFAULT 1,
    "slots_filled" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "shifts_job_id_starts_at_idx" ON "shifts"("job_id", "starts_at");
ALTER TABLE "shifts"
    ADD CONSTRAINT "shifts_job_id_fkey"
    FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "application_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED_BY_WORKER');

CREATE TABLE "applications" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "shift_id" INTEGER NOT NULL,
    "worker_user_id" INTEGER NOT NULL,
    "status" "application_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "applications_shift_id_worker_user_id_key" ON "applications"("shift_id", "worker_user_id");
CREATE INDEX "applications_worker_user_id_status_idx" ON "applications"("worker_user_id", "status");
ALTER TABLE "applications"
    ADD CONSTRAINT "applications_shift_id_fkey"
    FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "booking_status" AS ENUM ('CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- shift_start/shift_end are denormalized at booking time; they feed the
-- exclusion constraint that sql-migrations/0006 adds to this table.
CREATE TABLE "bookings" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "shift_id" INTEGER NOT NULL,
    "worker_user_id" INTEGER NOT NULL,
    "status" "booking_status" NOT NULL DEFAULT 'CONFIRMED',
    "shift_start" TIMESTAMPTZ(3) NOT NULL,
    "shift_end" TIMESTAMPTZ(3) NOT NULL,
    "amount_paise" BIGINT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "bookings_shift_id_worker_user_id_key" ON "bookings"("shift_id", "worker_user_id");
CREATE UNIQUE INDEX "bookings_idempotency_key_key" ON "bookings"("idempotency_key");
CREATE INDEX "bookings_worker_user_id_idx" ON "bookings"("worker_user_id");
ALTER TABLE "bookings"
    ADD CONSTRAINT "bookings_shift_id_fkey"
    FOREIGN KEY ("shift_id") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
