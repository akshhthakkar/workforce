import { PrismaClient } from "@prisma/client";

/**
 * Shared Prisma client for the API. Connects through the Supabase session
 * pooler (DATABASE_URL — see .env.example); session mode preserves prepared
 * statements, so Prisma needs no special configuration.
 */
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});
