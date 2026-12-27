import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";

/**
 * Postgres fixed-window rate limiter for this API's own mutating endpoints
 * (Supabase rate-limits its own OTP flows; ADR 0002). One upsert per check,
 * window resets lazily on the first request after expiry.
 */
@Injectable()
export class RateLimitService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  /** True when the caller is within `limit` hits per `windowSeconds`. */
  async consume(bucketKey: string, limit: number, windowSeconds: number): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<Array<{ count: number }>>`
      INSERT INTO rate_limits (bucket_key, window_start, count)
      VALUES (${bucketKey}, now(), 1)
      ON CONFLICT (bucket_key) DO UPDATE SET
        count = CASE
          WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN 1
          ELSE rate_limits.count + 1
        END,
        window_start = CASE
          WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) THEN now()
          ELSE rate_limits.window_start
        END
      RETURNING count
    `;
    return (rows[0]?.count ?? 1) <= limit;
  }
}
