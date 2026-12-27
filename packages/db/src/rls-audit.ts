import type { PrismaClient } from "@prisma/client";

/**
 * Lists every table in the public schema that does not have row level
 * security enabled. CI fails the build when this returns anything other than
 * an empty list for production tables — deny by default (ADR 0006).
 */
export async function listTablesWithoutRls(prisma: PrismaClient): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public' AND rowsecurity = false
    ORDER BY tablename
  `;
  return rows.map((row) => row.tablename);
}
