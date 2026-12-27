import { Controller, Get, Inject } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { Roles, StaffOnly } from "../identity/auth.decorators";

/**
 * The ops reports dashboard (plan v2 Stage 4): pilot targets computed from
 * real data — fill rate, attendance, repeat booking, payout timing,
 * contribution per shift.
 */
@Roles("OPERATIONS", "ADMIN", "FINANCE")
@StaffOnly()
@Controller("ops/reports")
export class ReportsController {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  @Get("pilot-targets")
  async pilotTargets() {
    const [totalShifts, totalBookings, completedBookings, totalPayouts] = await Promise.all([
      this.prisma.shift.count(),
      this.prisma.booking.count(),
      this.prisma.booking.count({ where: { status: "COMPLETED" } }),
      this.prisma.payout.count({ where: { status: "SENT" } }),
    ]);

    const slotsData = await this.prisma.shift.aggregate({
      _sum: { slotsTotal: true, slotsFilled: true },
    });
    const slotsTotal = slotsData._sum.slotsTotal ?? 0;
    const slotsFilled = slotsData._sum.slotsFilled ?? 0;
    const fillRate = slotsTotal > 0 ? (slotsFilled / slotsTotal) * 100 : 0;

    const attendanceData = await this.prisma.attendanceRecord.groupBy({
      by: ["status"],
      _count: { _all: true },
    });
    const attendanceCounts = new Map(
      attendanceData.map((row) => [row.status, row._count._all] as const),
    );
    const totalAttendance =
      (attendanceCounts.get("COMPLETED") ?? 0) +
      (attendanceCounts.get("NO_SHOW") ?? 0) +
      (attendanceCounts.get("DISPUTED") ?? 0);
    const attendanceRate =
      totalAttendance > 0 ? ((attendanceCounts.get("COMPLETED") ?? 0) / totalAttendance) * 100 : 0;

    // Repeat booking: workers with more than one completed booking.
    const allCompleted = await this.prisma.booking.findMany({
      where: { status: "COMPLETED" },
      select: { workerUserId: true },
    });
    const workerCounts = new Map<number, number>();
    for (const booking of allCompleted) {
      workerCounts.set(booking.workerUserId, (workerCounts.get(booking.workerUserId) ?? 0) + 1);
    }
    const repeatWorkers = [...workerCounts.values()].filter((count) => count > 1).length;
    const repeatRate =
      workerCounts.size > 0 ? (repeatWorkers / workerCounts.size) * 100 : 0;

    const openDisputes = await this.prisma.dispute.count({ where: { status: "OPEN" } });
    const openIncidents = await this.prisma.incident.count({
      where: { status: { not: "RESOLVED" } },
    });

    return {
      fillRatePercent: Math.round(fillRate * 10) / 10,
      attendanceRatePercent: Math.round(attendanceRate * 10) / 10,
      repeatBookingPercent: Math.round(repeatRate * 10) / 10,
      totalShifts,
      totalBookings,
      completedBookings,
      totalPayouts,
      slotsFilled,
      slotsTotal,
      openDisputes,
      openIncidents,
      targets: {
        fillRate: { current: Math.round(fillRate * 10) / 10, target: 85, met: fillRate >= 85 },
        attendance: { current: Math.round(attendanceRate * 10) / 10, target: 95, met: attendanceRate >= 95 },
        repeatBooking: { current: Math.round(repeatRate * 10) / 10, target: 40, met: repeatRate >= 40 },
        safety: { current: openIncidents, target: 0, met: openIncidents === 0 },
      },
    };
  }
}
