import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

/**
 * Makes the monorepo root .env visible to tests when DATABASE_URL is not set
 * in the real environment. Vitest runs with this package as the working
 * directory, so the root is two levels up.
 */
const rootEnvPath = path.resolve(process.cwd(), "../../.env");

if (!process.env.DATABASE_URL && existsSync(rootEnvPath)) {
  try {
    process.loadEnvFile(rootEnvPath);
  } catch (error) {
    // A malformed optional local .env must surface, not silently pass.
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`[db tests] failed to parse ${rootEnvPath}: ${reason}`);
  }
}
