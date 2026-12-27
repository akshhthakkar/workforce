#!/usr/bin/env node
/**
 * Applies the raw SQL migrations from sql-migrations/ — the SQL Prisma Migrate
 * cannot express: extensions, RLS, exclusion constraints and
 * CREATE INDEX CONCURRENTLY (ADR 0003).
 *
 * Rules:
 * - Applied files are tracked in workforce_meta.sql_migrations and never
 *   re-run. Files are immutable once committed.
 * - Each file's statements run via the simple query protocol, one statement
 *   after another in its own implicit transaction (required for
 *   CREATE INDEX CONCURRENTLY).
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { loadRootEnv } from "./load-root-env.mjs";

const MIGRATIONS_DIR = path.join(process.cwd(), "sql-migrations");
const TRACKING_SCHEMA = "workforce_meta";
const TRACKING_TABLE = "sql_migrations";

async function main() {
  loadRootEnv();
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("[sql-migrations] DATABASE_URL is required — see .env.example.");
    process.exit(1);
  }

  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql")).sort();
  if (files.length === 0) {
    console.error(`[sql-migrations] no .sql files found in ${MIGRATIONS_DIR}.`);
    process.exit(1);
  }

  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${TRACKING_SCHEMA}`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${TRACKING_SCHEMA}.${TRACKING_TABLE} (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const { rows } = await client.query(`SELECT name FROM ${TRACKING_SCHEMA}.${TRACKING_TABLE}`);
    const applied = new Set(rows.map((row) => row.name));

    for (const file of files) {
      if (applied.has(file)) {
        continue;
      }
      const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      console.log(`[sql-migrations] applying ${file}`);
      // Simple query protocol: multi-statement strings run statement by
      // statement, each in its own implicit transaction.
      await client.query(sql);
      await client.query(
        `INSERT INTO ${TRACKING_SCHEMA}.${TRACKING_TABLE} (name) VALUES ($1)`,
        [file],
      );
      console.log(`[sql-migrations] applied  ${file}`);
    }
    console.log("[sql-migrations] database is up to date.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`[sql-migrations] failed: ${reason}`);
  process.exit(1);
});
