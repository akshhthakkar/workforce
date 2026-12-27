-- Stage 0 baseline: identity table only.
--
-- Hand-seeded so `prisma migrate deploy` can bootstrap a fresh database
-- (CI, Render, Supabase) without a shadow database. Snake_case identifiers and
-- integer identity primary keys follow the Postgres best-practices skill;
-- see docs/adr/0003-raw-sql-migrations.md before touching this file.

CREATE TYPE "user_role" AS ENUM ('WORKER', 'BUSINESS', 'OPERATIONS', 'FINANCE', 'ADMIN');

CREATE TABLE "users" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    "email" TEXT,
    "phone" TEXT,
    "role" "user_role" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
