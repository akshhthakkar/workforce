import type { PrismaClient } from "@prisma/client";

/** Queue task type for automated backup-pool replacement (Stage 5). */
export const AUTO_REPLACEMENT_TASK_TYPE = "staffing.auto_replacement";

/** Cancellation within this window of shift start triggers auto-replacement. */
export const REPLACEMENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Finds a backup-pool worker who can take over the freed slot.
 * Exported for testability.
 */
export async function findBackupCandidate(
  prisma: PrismaClient,
  shiftId: number,
  excludeWorkerUserId: number,
): Promise<{ userId: number; fullName: string } | null> {
  const candidates = await prisma.workerProfile.findMany({
    where: {
      userId: { not: excludeWorkerUserId },
      backupPool: true,
    },
    select: { userId: true, fullName: true },
    orderBy: { userId: "asc" },
    take: 10,
  });

  // The exclusion constraint on bookings backstops double-booking: the
  // booking service's instantBook rejects overlaps with a clean 409.
  // We try candidates in order; the first that succeeds wins.
  for (const candidate of candidates) {
    const hasBooking = await prisma.booking.findFirst({
      where: {
        workerUserId: candidate.userId,
        shiftId,
        status: { in: ["CONFIRMED", "CHECKED_IN"] },
      },
    });
    if (hasBooking === null) {
      return candidate;
    }
  }
  return null;
}
