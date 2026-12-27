/**
 * Supabase's session pooler allows 15 clients in total. Prisma's own default
 * (2 x CPUs + 1 per process) exceeds that, and requests then fail instead of
 * waiting. Cap each process and let the surplus queue. Values already in the
 * URL win; DB_CONNECTION_LIMIT raises the cap on a bigger database.
 */
export const DEFAULT_CONNECTION_LIMIT = 5;
export const DEFAULT_POOL_TIMEOUT_SECONDS = 20;

export function withPoolDefaults(databaseUrl: string, limit?: string): string {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    // Leave a malformed URL for Prisma to report.
    return databaseUrl;
  }
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", limit || String(DEFAULT_CONNECTION_LIMIT));
  }
  if (!url.searchParams.has("pool_timeout")) {
    url.searchParams.set("pool_timeout", String(DEFAULT_POOL_TIMEOUT_SECONDS));
  }
  return url.toString();
}
