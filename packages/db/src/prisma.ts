import { PrismaClient } from "@prisma/client";
import { withPoolDefaults } from "./pool";

/**
 * Shared Prisma client for the API. Connects through the Supabase session
 * pooler (DATABASE_URL — see .env.example); session mode preserves prepared
 * statements, so Prisma needs no special configuration.
 */
const databaseUrl = process.env.DATABASE_URL;

export const prisma = new PrismaClient({
  ...(databaseUrl
    ? { datasourceUrl: withPoolDefaults(databaseUrl, process.env.DB_CONNECTION_LIMIT) }
    : {}),
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});
