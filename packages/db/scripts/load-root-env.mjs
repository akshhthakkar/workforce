/**
 * Loads the monorepo root .env into process.env — never overriding variables
 * that are already set (Node's loadEnvFile skips existing keys). No-op when
 * the file does not exist; platforms inject environment variables directly.
 *
 * @returns {boolean} true when the root .env was found and loaded.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import process from "node:process";

export function loadRootEnv() {
  if (process.env.DATABASE_URL) {
    // A real environment variable always wins; nothing to load.
    return false;
  }
  const rootEnvUrl = new URL("../../../.env", import.meta.url);
  if (!existsSync(rootEnvUrl)) {
    return false;
  }
  const rootEnvPath = fileURLToPath(rootEnvUrl);
  try {
    process.loadEnvFile(rootEnvPath);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse ${rootEnvPath}: ${reason}`);
  }
  return true;
}
