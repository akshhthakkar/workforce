import { z } from "zod";

export const createJobSchema = z.object({
  title: z.string().min(4).max(120),
  description: z.string().min(10).max(2000),
  venueName: z.string().min(2).max(160),
  venueArea: z.string().min(2).max(160),
  venueLat: z.number().min(-90).max(90),
  venueLng: z.number().min(-180).max(180),
  payRupeesPerHour: z.number().int().positive().max(100_000),
  shifts: z
    .array(
      z
        .object({
          startsAt: z.string().datetime(),
          endsAt: z.string().datetime(),
          slotsTotal: z.number().int().min(1).max(500),
        })
        .refine((shift) => Date.parse(shift.endsAt) > Date.parse(shift.startsAt), {
          message: "a shift must end after it starts",
        }),
    )
    .min(1)
    .max(30),
});
export type CreateJobInput = z.infer<typeof createJobSchema>;

export const jobFeedQuerySchema = z.object({
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  /** Metres from the given point. */
  withinMeters: z.coerce.number().int().min(100).max(50_000).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  /** ISO date: only shifts starting on/after this (UTC). */
  from: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), { message: "from must be an ISO date" })
    .transform((value) => new Date(value).toISOString())
    .optional(),
});
export type JobFeedQuery = z.infer<typeof jobFeedQuerySchema>;

export const applySchema = z.object({
  shiftId: z.number().int().positive(),
});
export type ApplyInput = z.infer<typeof applySchema>;

export const applicationDecisionSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});
export type ApplicationDecision = z.infer<typeof applicationDecisionSchema>;
