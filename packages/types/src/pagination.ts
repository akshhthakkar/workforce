import { z } from "zod";

/**
 * Cursor pagination contract for list endpoints (job feed, rosters, staff
 * lists). Cursor-based by design: stable under concurrent inserts and cheap
 * on large tables. Consumers extend `cursorPageSchema` with their own item
 * schema: `cursorPageSchema.extend({ items: z.array(jobSchema) })`.
 */

export const cursorQuerySchema = z.object({
  /** Opaque cursor from the previous page's nextCursor. */
  cursor: z.string().min(1).optional(),
  /** Page size, bounded to protect the API. */
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type CursorQuery = z.infer<typeof cursorQuerySchema>;

export const cursorPageSchema = z.object({
  items: z.array(z.unknown()),
  /** Pass to the next request as ?cursor= ; null when this is the last page. */
  nextCursor: z.string().min(1).nullable(),
  hasNextPage: z.boolean(),
  /** Total count, included only when cheap to compute. */
  totalCount: z.number().int().nonnegative().optional(),
});

export type CursorPage = z.infer<typeof cursorPageSchema>;
