-- Stage 3: attendance and money (ADR 0008). Hand-seeded.
-- The ledger append-only triggers live in sql-migrations/0009.

ALTER TABLE "shifts" ADD COLUMN "check_in_code" TEXT;

CREATE TYPE "attendance_status" AS ENUM ('CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'DISPUTED');

CREATE TABLE "attendance_records" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "booking_id" INTEGER NOT NULL,
    "worker_user_id" INTEGER NOT NULL,
    "status" "attendance_status" NOT NULL,
    "checked_in_at" TIMESTAMPTZ(3),
    "checked_out_at" TIMESTAMPTZ(3),
    "approved_by_id" INTEGER,
    "approved_at" TIMESTAMPTZ(3),
    "needs_review" BOOLEAN NOT NULL DEFAULT false,
    "correction_note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "attendance_records_booking_id_key" ON "attendance_records"("booking_id");
CREATE INDEX "attendance_records_worker_user_id_status_idx" ON "attendance_records"("worker_user_id", "status");
ALTER TABLE "attendance_records"
    ADD CONSTRAINT "attendance_records_booking_id_fkey"
    FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ledger_accounts" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ledger_accounts_name_key" ON "ledger_accounts"("name");

CREATE TABLE "ledger_entries" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "debit_account_id" INTEGER NOT NULL,
    "credit_account_id" INTEGER NOT NULL,
    "amount_paise" BIGINT NOT NULL,
    "ref_type" TEXT NOT NULL,
    "ref_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ledger_entries_idempotency_key_key" ON "ledger_entries"("idempotency_key");
CREATE INDEX "ledger_entries_debit_account_id_idx" ON "ledger_entries"("debit_account_id");
CREATE INDEX "ledger_entries_credit_account_id_idx" ON "ledger_entries"("credit_account_id");
ALTER TABLE "ledger_entries"
    ADD CONSTRAINT "ledger_entries_debit_account_id_fkey"
    FOREIGN KEY ("debit_account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ledger_entries"
    ADD CONSTRAINT "ledger_entries_credit_account_id_fkey"
    FOREIGN KEY ("credit_account_id") REFERENCES "ledger_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payment_intents" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "business_profile_id" INTEGER NOT NULL,
    "job_id" INTEGER,
    "amount_paise" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "provider_ref" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "payment_intents_provider_ref_key" ON "payment_intents"("provider_ref");
CREATE UNIQUE INDEX "payment_intents_idempotency_key_key" ON "payment_intents"("idempotency_key");
CREATE INDEX "payment_intents_business_profile_id_idx" ON "payment_intents"("business_profile_id");
ALTER TABLE "payment_intents"
    ADD CONSTRAINT "payment_intents_business_profile_id_fkey"
    FOREIGN KEY ("business_profile_id") REFERENCES "business_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "payouts" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "worker_user_id" INTEGER NOT NULL,
    "booking_id" INTEGER,
    "amount_paise" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "provider_ref" TEXT,
    "failure_note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "payouts_provider_ref_key" ON "payouts"("provider_ref");
CREATE INDEX "payouts_worker_user_id_idx" ON "payouts"("worker_user_id");

CREATE TABLE "invoices" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "business_profile_id" INTEGER NOT NULL,
    "payment_intent_id" INTEGER,
    "pay_paise" BIGINT NOT NULL,
    "fee_paise" BIGINT NOT NULL,
    "tax_paise" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DUE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "invoices_business_profile_id_idx" ON "invoices"("business_profile_id");
ALTER TABLE "invoices"
    ADD CONSTRAINT "invoices_business_profile_id_fkey"
    FOREIGN KEY ("business_profile_id") REFERENCES "business_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
