import { z } from "zod";

/**
 * Stage 1 minimal intake (plan v2): name, phone (verified by a staff call,
 * not SMS), area, languages, and an explicit 18+ confirmation. No bank
 * details until payouts (ADR 0004).
 */

export const LANGUAGE_CODES = ["en", "hi", "gu"] as const;

export const phoneSchema = z
  .string()
  .regex(/^\+?[0-9]{10,14}$/, "phone must be 10-14 digits, optional + prefix");

export const workerSignupSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: phoneSchema,
  area: z.string().min(2).max(120),
  languages: z.array(z.enum(LANGUAGE_CODES)).min(1).max(3),
  adultConfirmed: z.boolean().refine((value) => value, {
    message: "you must confirm that you are 18 or older",
  }),
});
export type WorkerSignupInput = z.infer<typeof workerSignupSchema>;

export const businessSignupSchema = z.object({
  companyName: z.string().min(2).max(160),
  contactName: z.string().min(2).max(120),
  phone: phoneSchema,
});
export type BusinessSignupInput = z.infer<typeof businessSignupSchema>;
