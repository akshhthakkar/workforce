import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * Loads the monorepo root .env when the real environment has not already set
 * the database/queue URLs, so integration suites can run locally. Vitest runs
 * with this package as the working directory, so the root is two levels up.
 */
const rootEnvPath = path.resolve(process.cwd(), "../../.env");

if ((!process.env.DATABASE_URL || !process.env.REDIS_URL) && existsSync(rootEnvPath)) {
  try {
    process.loadEnvFile(rootEnvPath);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[api tests] failed to parse ${rootEnvPath}: ${reason}`);
  }
}
