#!/usr/bin/env node
/**
 * Runs a command with the monorepo root .env loaded into process.env (real
 * environment variables always win). Lets the Prisma CLI and other tools see
 * the root DATABASE_URL without duplicating environment files per package.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";
import { loadRootEnv } from "./load-root-env.mjs";

const [command, ...args] = process.argv.slice(2);

if (!command) {
  console.error("[with-env] usage: node scripts/with-env.mjs <command> [args...]");
  process.exit(1);
}

try {
  loadRootEnv();
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`[with-env] ${reason}`);
  process.exit(1);
}

const result = spawnSync(command, args, {
  stdio: "inherit",
  env: process.env,
  // Windows resolves .cmd shims (prisma.cmd) only through a shell.
  shell: process.platform === "win32",
});

process.exit(result.status ?? 1);
