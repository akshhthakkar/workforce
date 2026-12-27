import { execFileSync } from "node:child_process";
import process from "node:process";
import { beforeAll, describe, expect, it } from "vitest";
import { listTablesWithoutRls, prisma } from "../src/index";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.warn(
    "[db] DATABASE_URL not set — RLS integration tests are SKIPPED. " +
      "They run in CI and locally against Postgres/Supabase; see docs/dev-setup.md.",
  );
}

(databaseUrl ? describe : describe.skip)("RLS deny-by-default (integration)", () => {
  beforeAll(() => {
    // Self-contained: bring the database to the current migration state.
    execFileSync("node", ["scripts/with-env.mjs", "prisma", "migrate", "deploy"], {
      stdio: "inherit",
    });
    execFileSync("node", ["scripts/apply-sql-migrations.mjs"], { stdio: "inherit" });
  });

  it("flags a newly created table that lacks RLS", async () => {
    await prisma.$executeRawUnsafe("CREATE TABLE rls_probe_unprotected (id INT)");
    try {
      expect(await listTablesWithoutRls(prisma)).toContain("rls_probe_unprotected");
    } finally {
      await prisma.$executeRawUnsafe("DROP TABLE rls_probe_unprotected");
    }
  });

  it("clears a table from the audit once RLS is enabled", async () => {
    await prisma.$executeRawUnsafe("CREATE TABLE rls_probe_protected (id INT)");
    try {
      await prisma.$executeRawUnsafe(
        "ALTER TABLE rls_probe_protected ENABLE ROW LEVEL SECURITY",
      );
      expect(await listTablesWithoutRls(prisma)).not.toContain("rls_probe_protected");
    } finally {
      await prisma.$executeRawUnsafe("DROP TABLE rls_probe_protected");
    }
  });

  it("has RLS enabled on every public table after migrations", async () => {
    expect(await listTablesWithoutRls(prisma)).toEqual([]);
  });
});
