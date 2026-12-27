import { HttpException } from "@nestjs/common";

/** Machine-readable problem codes the booking endpoints raise. */
export const BOOKING_CODES = {
  SHIFT_NOT_FOUND: "SHIFT_NOT_FOUND",
  SHIFT_FULL: "SHIFT_FULL",
  SHIFT_NOT_OPEN: "SHIFT_NOT_OPEN",
  ALREADY_BOOKED: "ALREADY_BOOKED",
  OVERLAP: "OVERLAP",
  ROLE_MISMATCH: "ROLE_MISMATCH",
} as const;

export function bookingProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/**
 * Instant booking by a verified worker onto one open slot of a shift
 * (plan v2, invariant #1).
 */
export interface InstantBookingInput {
  shiftId: number;
  idempotencyKey: string;
}

/** Paise earned for a shift: hourly pay × hours, rounded to whole paise. */
export function shiftEarningsPaise(
  payPaisePerHour: bigint,
  startsAt: Date,
  endsAt: Date,
): bigint {
  const msPerHour = 3_600_000n;
  const ms = BigInt(endsAt.getTime() - startsAt.getTime());
  if (ms <= 0n) {
    throw new Error("shift must end after it starts");
  }
  const wholeHours = ms / msPerHour;
  const remainder = ms % msPerHour;
  // Partial hours round up: a worker present 5.5 hours is paid 6.
  const billableHours = remainder === 0n ? wholeHours : wholeHours + 1n;
  return payPaisePerHour * billableHours;
}
