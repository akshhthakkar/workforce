import type { PrismaClient } from "@prisma/client";

/**
 * Lists every table in the public schema that does not have row level
 * security enabled. CI fails the build when this returns anything other than
 * an empty list for production tables — deny by default (ADR 0006).
 */
export async function listTablesWithoutRls(prisma: PrismaClient): Promise<string[]> {
  const rows = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT t.tablename
    FROM pg_tables t
    WHERE t.schemaname = 'public' AND t.rowsecurity = false
      -- Tables installed by an extension (PostGIS's spatial_ref_sys where the
      -- image preloads it into public) belong to the extension, not the app.
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.classid = 'pg_class'::regclass
          AND d.objid = format('%I.%I', t.schemaname, t.tablename)::regclass
          AND d.deptype = 'e'
      )
    ORDER BY t.tablename
  `;
  return rows.map((row) => row.tablename);
}
