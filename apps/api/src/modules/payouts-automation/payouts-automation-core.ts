import type { PrismaClient } from "@prisma/client";

/** Queue task type for the automated payout sweep (Stage 5, plan v2). */
export const AUTO_PAYOUT_TASK_TYPE = "payouts.auto_run";

/** How often the payout sweep runs (every 4 hours). */
export const AUTO_PAYOUT_INTERVAL_MS = 4 * 60 * 60 * 1000;

/** Queue task type for the daily reconciliation sweep. */
export const RECONCILIATION_TASK_TYPE = "reconciliation.daily";

/** How often reconciliation runs (once a day). */
export const RECONCILIATION_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Finds approved completed attendance records that have no payout yet.
 * Exported for testability.
 */
export async function findUnpaidAttendance(
  prisma: PrismaClient,
): Promise<
  Array<{
    attendanceId: number;
    bookingId: number;
    workerUserId: number;
    amountPaise: bigint;
    businessProfileId: number | null;
  }>
> {
  const records = await prisma.attendanceRecord.findMany({
    where: {
      status: "COMPLETED",
      approvedAt: { not: null },
    },
    include: {
      booking: {
        select: {
          id: true,
          workerUserId: true,
          amountPaise: true,
          shift: { select: { job: { select: { businessId: true } } } },
        },
      },
    },
    take: 100,
    orderBy: { approvedAt: "asc" },
  });

  // Filter out records that already have a payout for this booking.
  const bookingIds = records.map((record) => record.bookingId);
  const existingPayouts = bookingIds.length > 0
    ? await prisma.payout.findMany({
        where: { bookingId: { in: bookingIds } },
        select: { bookingId: true },
      })
    : [];
  const paidBookingIds = new Set(existingPayouts.map((payout) => payout.bookingId));

  return records
    .filter((record) => !paidBookingIds.has(record.bookingId) && record.booking.amountPaise !== null)
    .map((record) => ({
      attendanceId: record.id,
      bookingId: record.booking.id,
      workerUserId: record.booking.workerUserId,
      amountPaise: record.booking.amountPaise as bigint,
      businessProfileId: record.booking.shift.job.businessId,
    }));
}
