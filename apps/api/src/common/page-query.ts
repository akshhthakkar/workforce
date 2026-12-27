import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

const pageQuerySchema = z.object({
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

/** Cursor paging for newest-first lists. */
export function parsePageQuery(query: unknown): z.infer<typeof pageQuerySchema> {
  const parsed = pageQuerySchema.safeParse(query ?? {});
  if (!parsed.success) {
    throw new BadRequestException("cursor and limit must be positive integers (limit up to 200)");
  }
  return parsed.data;
}
