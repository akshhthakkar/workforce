-- Stage 1: identity link, profiles, consent, verification, pilot log,
-- audit trail and rate limiting. Hand-seeded; see ADR 0003 before touching.

ALTER TABLE "users" ADD COLUMN "auth_user_id" UUID;
CREATE UNIQUE INDEX "users_auth_user_id_key" ON "users"("auth_user_id");

CREATE TABLE "worker_profiles" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" INTEGER NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "languages" TEXT[] NOT NULL,
    "adult_confirmed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "worker_profiles_user_id_key" ON "worker_profiles"("user_id");
ALTER TABLE "worker_profiles"
    ADD CONSTRAINT "worker_profiles_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "business_profiles" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" INTEGER NOT NULL,
    "company_name" TEXT NOT NULL,
    "contact_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "business_profiles_user_id_key" ON "business_profiles"("user_id");
ALTER TABLE "business_profiles"
    ADD CONSTRAINT "business_profiles_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "consent_records" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "user_id" INTEGER NOT NULL,
    "notice_version" TEXT NOT NULL,
    "consent_type" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "consent_records_user_id_idx" ON "consent_records"("user_id");

CREATE TYPE "verification_method" AS ENUM ('PHONE_CALL');
CREATE TYPE "verification_status" AS ENUM ('VERIFIED', 'REJECTED');

CREATE TABLE "verification_records" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "subject_user_id" INTEGER NOT NULL,
    "method" "verification_method" NOT NULL,
    "status" "verification_status" NOT NULL,
    "verified_by_id" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "verification_records_subject_user_id_idx" ON "verification_records"("subject_user_id");

CREATE TYPE "pilot_entry_type" AS ENUM ('SHIFT', 'ATTENDANCE', 'PAYMENT');

CREATE TABLE "pilot_log" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "entry_type" "pilot_entry_type" NOT NULL,
    "worker_name" TEXT NOT NULL,
    "worker_phone" TEXT NOT NULL,
    "worker_user_id" INTEGER,
    "payload" JSONB NOT NULL,
    "amount_paise" BIGINT,
    "occurred_on" DATE NOT NULL,
    "recorded_by_id" INTEGER NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "pilot_log_entry_type_occurred_on_idx" ON "pilot_log"("entry_type", "occurred_on");

CREATE TABLE "audit_logs" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "actor_user_id" INTEGER,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "request_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

CREATE TABLE "rate_limits" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "bucket_key" TEXT NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX "rate_limits_bucket_key_key" ON "rate_limits"("bucket_key");
