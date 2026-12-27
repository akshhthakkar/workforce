import type { PrismaClient } from "@prisma/client";

/** Instant booking eligibility (plan v2 Stage 5). */
export const INSTANT_BOOK_MIN_COMPLETED = 3;
export const INSTANT_BOOK_MIN_RATING = 4.0;

export const BOOKING_CODES_ELIGIBILITY = {
  NOT_ELIGIBLE: "NOT_ELIGIBLE",
} as const;

export interface EligibilityResult {
  eligible: boolean;
  completedShifts: number;
  averageRating: number | null;
  reason: string | null;
}

/**
 * A worker is eligible for instant booking when they have completed at
 * least INSTANT_BOOK_MIN_COMPLETED shifts and hold an average rating of
 * INSTANT_BOOK_MIN_RATING or higher. New workers (no rating yet) start on
 * the application path — the business reviews them before approval.
 */
export async function checkInstantBookingEligibility(
  prisma: PrismaClient,
  workerUserId: number,
): Promise<EligibilityResult> {
  const completedShifts = await prisma.booking.count({
    where: { workerUserId, status: "COMPLETED" },
  });

  if (completedShifts < INSTANT_BOOK_MIN_COMPLETED) {
    return {
      eligible: false,
      completedShifts,
      averageRating: null,
      reason: `complete ${INSTANT_BOOK_MIN_COMPLETED - completedShifts} more shift${INSTANT_BOOK_MIN_COMPLETED - completedShifts === 1 ? "" : "s"} to unlock instant booking`,
    };
  }

  const ratingAgg = await prisma.rating.aggregate({
    where: { workerUserId },
    _avg: { stars: true },
    _count: { _all: true },
  });

  // No ratings yet → eligible (experienced enough from completed shifts).
  if (ratingAgg._count._all === 0) {
    return { eligible: true, completedShifts, averageRating: null, reason: null };
  }

  const averageRating = ratingAgg._avg.stars ?? 0;
  if (averageRating < INSTANT_BOOK_MIN_RATING) {
    return {
      eligible: false,
      completedShifts,
      averageRating,
      reason: `your average rating is ${averageRating.toFixed(1)} — raise it to ${INSTANT_BOOK_MIN_RATING} to unlock instant booking`,
    };
  }

  return { eligible: true, completedShifts, averageRating, reason: null };
}
