import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.join(process.cwd(), "sql-migrations");

async function listSqlMigrations(): Promise<string[]> {
  const files = await readdir(MIGRATIONS_DIR);
  return files.filter((file) => file.endsWith(".sql")).sort();
}

describe("sql-migrations", () => {
  it("ships ordered, zero-padded, non-empty .sql files", async () => {
    const files = await listSqlMigrations();
    expect(files.length).toBeGreaterThanOrEqual(2);
    for (const file of files) {
      expect(file).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
      const content = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      expect(content.trim().length).toBeGreaterThan(0);
    }
  });

  it("starts with the extensions and RLS baseline migrations", async () => {
    const files = await listSqlMigrations();
    expect(files.slice(0, 2)).toEqual(["0001_extensions.sql", "0002_rls_baseline.sql"]);
  });

  it("enables RLS in the baseline migration", async () => {
    const sql = await readFile(path.join(MIGRATIONS_DIR, "0002_rls_baseline.sql"), "utf8");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
  });
});
