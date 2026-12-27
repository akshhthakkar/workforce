import { z } from "zod";

export const staffingRequestSchema = z.object({
  title: z.string().min(4).max(120),
  description: z.string().min(10).max(2000),
  venueName: z.string().min(2).max(160),
  venueArea: z.string().min(2).max(160),
  venueLat: z.number().min(-90).max(90),
  venueLng: z.number().min(-180).max(180),
  payRupeesPerHour: z.number().int().positive().max(100_000),
  slotsTotal: z.number().int().min(1).max(500),
  shiftsPerDay: z.number().int().min(1).max(3).default(1),
  days: z.number().int().min(1).max(30).default(1),
});
export type StaffingRequestInput = z.infer<typeof staffingRequestSchema>;

export const quoteSchema = z.object({
  quotedRupees: z.number().int().positive(),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const replacementSchema = z.object({
  bookingId: z.number().int().positive(),
});
export type ReplacementInput = z.infer<typeof replacementSchema>;
