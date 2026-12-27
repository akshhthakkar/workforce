/** One-off diagnostic: which schema holds which jobs table + migration history. */
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const schemas = await client.query(
    "SELECT table_schema, table_name FROM information_schema.tables WHERE table_name = 'jobs'",
  );
  console.log("jobs tables:", schemas.rows.map((row) => `${row.table_schema}.${row.table_name}`).join(", "));

  const columns = await client.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'jobs' ORDER BY ordinal_position",
  );
  console.log("public.jobs columns:", columns.rows.map((row) => row.column_name).join(", "));

  const searchPath = await client.query("SHOW search_path");
  console.log("search_path:", searchPath.rows[0]?.search_path);

  const migrations = await client.query(
    "SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY finished_at",
  );
  console.log("prisma migrations applied:");
  for (const row of migrations.rows) {
    console.log(`  ${row.migration_name}`);
  }
} finally {
  await client.end();
}
