-- Stage 4: managed staffing, support and notification preferences (ADR 0008).

CREATE TYPE "staffing_order_status" AS ENUM ('REQUESTED', 'QUOTED', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED');

CREATE TABLE "staffing_orders" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "business_profile_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "venue_name" TEXT NOT NULL,
    "venue_area" TEXT NOT NULL,
    "venue_lat" DECIMAL(9, 6) NOT NULL,
    "venue_lng" DECIMAL(9, 6) NOT NULL,
    "pay_paise_per_hour" BIGINT NOT NULL,
    "slots_total" INTEGER NOT NULL,
    "shifts_per_day" INTEGER NOT NULL DEFAULT 1,
    "days" INTEGER NOT NULL DEFAULT 1,
    "status" "staffing_order_status" NOT NULL DEFAULT 'REQUESTED',
    "quoted_paise" BIGINT,
    "approved_by_id" INTEGER,
    "approved_at" TIMESTAMPTZ(3),
    "job_id" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "staffing_orders_business_profile_id_idx" ON "staffing_orders"("business_profile_id");
ALTER TABLE "staffing_orders"
    ADD CONSTRAINT "staffing_orders_business_profile_id_fkey"
    FOREIGN KEY ("business_profile_id") REFERENCES "business_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "dispute_status" AS ENUM ('OPEN', 'RESOLVED_WORKER', 'RESOLVED_BUSINESS', 'RESOLVED_SPLIT', 'REJECTED');

CREATE TABLE "disputes" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "booking_id" INTEGER NOT NULL,
    "raised_by_id" INTEGER NOT NULL,
    "status" "dispute_status" NOT NULL DEFAULT 'OPEN',
    "reason" TEXT NOT NULL,
    "resolution" TEXT,
    "resolved_by_id" INTEGER,
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "disputes_booking_id_idx" ON "disputes"("booking_id");
ALTER TABLE "disputes"
    ADD CONSTRAINT "disputes_booking_id_fkey"
    FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "incidents" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "reported_by_id" INTEGER NOT NULL,
    "booking_id" INTEGER,
    "kind" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" INTEGER,
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "incidents_reported_by_id_idx" ON "incidents"("reported_by_id");

CREATE TABLE "ratings" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "booking_id" INTEGER NOT NULL,
    "worker_user_id" INTEGER NOT NULL,
    "business_profile_id" INTEGER NOT NULL,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "appeal_reason" TEXT,
    "appealed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "ratings_booking_id_key" ON "ratings"("booking_id");
CREATE INDEX "ratings_worker_user_id_idx" ON "ratings"("worker_user_id");
ALTER TABLE "ratings"
    ADD CONSTRAINT "ratings_booking_id_fkey"
    FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "notification_preferences" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" INTEGER NOT NULL,
    "event_type" TEXT NOT NULL,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "push_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "notification_preferences_user_id_event_type_key" ON "notification_preferences"("user_id", "event_type");
