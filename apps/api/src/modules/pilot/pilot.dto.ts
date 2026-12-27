import { z } from "zod";

/**
 * The manual pilot log (plan v2 Stage 1): shifts, attendance and payments
 * recorded by operations staff, every mutation audited. Amounts are paise
 * integers (ADR 0004).
 */

const workerRef = {
  workerName: z.string().min(2).max(120),
  workerPhone: z.string().regex(/^\+?[0-9]{10,14}$/),
};

export const pilotEntrySchema = z.discriminatedUnion("entryType", [
  z.object({
    entryType: z.literal("SHIFT"),
    ...workerRef,
    occurredOn: z.string().date(),
    payload: z.object({
      venue: z.string().min(2).max(160),
      role: z.string().min(2).max(120),
      startedAt: z.string().min(4),
      endedAt: z.string().min(4),
      hourlyPayPaise: z.number().int().positive(),
    }),
    amountPaise: z.number().int().positive().optional(),
    note: z.string().max(500).optional(),
  }),
  z.object({
    entryType: z.literal("ATTENDANCE"),
    ...workerRef,
    occurredOn: z.string().date(),
    payload: z.object({
      status: z.enum(["PRESENT", "PARTIAL", "ABSENT"]),
      hoursWorked: z.number().min(0).max(24).optional(),
      shiftRef: z.string().max(120).optional(),
    }),
    amountPaise: z.number().int().positive().optional(),
    note: z.string().max(500).optional(),
  }),
  z.object({
    entryType: z.literal("PAYMENT"),
    ...workerRef,
    occurredOn: z.string().date(),
    payload: z.object({
      method: z.enum(["CASH", "UPI", "BANK"]),
      paidOn: z.string().min(4),
      shiftRef: z.string().max(120).optional(),
    }),
    amountPaise: z.number().int().positive(),
    note: z.string().max(500).optional(),
  }),
]);
export type PilotEntryInput = z.infer<typeof pilotEntrySchema>;

export const pilotEntryUpdateSchema = z.object({
  amountPaise: z.number().int().positive().optional(),
  note: z.string().max(500).optional(),
});
export type PilotEntryUpdate = z.infer<typeof pilotEntryUpdateSchema>;

export const pilotQuerySchema = z.object({
  entryType: z.enum(["SHIFT", "ATTENDANCE", "PAYMENT"]).optional(),
  cursor: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type PilotQuery = z.infer<typeof pilotQuerySchema>;
