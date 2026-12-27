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
  // The exclusion constraint on bookings still backstops overlaps.
  const onShift = await prisma.booking.findMany({
    where: { shiftId, status: { in: ["CONFIRMED", "CHECKED_IN"] } },
    select: { workerUserId: true },
  });
  return prisma.workerProfile.findFirst({
    where: {
      userId: { notIn: [excludeWorkerUserId, ...onShift.map((booking) => booking.workerUserId)] },
      backupPool: true,
    },
    select: { userId: true, fullName: true },
    orderBy: { userId: "asc" },
  });
}
