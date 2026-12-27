import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { QUEUE_PORT, type QueuePort } from "../../queue/queue.service";
import { AuditService } from "../platform/audit.service";
import { BookingService } from "../booking/booking.service";
import { RateLimitService } from "../platform/rate-limit.service";
import {
  ATTENDANCE_CODES,
  AUTO_REVIEW_GRACE_MS,
  AUTO_REVIEW_TASK_TYPE,
  CHECK_IN_ATTEMPT_LIMIT,
  CHECK_IN_ATTEMPT_WINDOW_SECONDS,
  attendanceProblem,
} from "./attendance-core";

/**
 * Attendance (ADR 0008): workers check in with the per-shift code and check
 * out; supervisors approve; corrections are audited. Employer silence —
 * nobody approving after the shift plus a grace period — flags the record for
 * ops review through the queue outbox, and undisputed earnings still pay on
 * time (plan invariant #5).
 */
@Injectable()
export class AttendanceService {
  private payments: { accrueForAttendance(input: {
    attendanceId: number;
    bookingId: number;
    workerUserId: number;
    businessProfileId: number;
    amountPaise: bigint;
  }): Promise<void> } | null = null;

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
    // Null defaults keep suites that construct this service directly working;
    // Nest always injects the real instances.
    @Inject(BookingService) private readonly bookings: BookingService | null = null,
    @Inject(RateLimitService) private readonly rateLimit: RateLimitService | null = null,
  ) {}

  /** Payments module wires itself at boot (circular-dependency break). */
  setPayments(payments: {
    accrueForAttendance(input: {
      attendanceId: number;
      bookingId: number;
      workerUserId: number;
      businessProfileId: number;
      amountPaise: bigint;
    }): Promise<void>;
  }): void {
    this.payments = payments;
  }

  async checkIn(
    workerUserId: number,
    input: { shiftId: number; code: string },
    requestId: string,
  ): Promise<{ attendanceId: number }> {
    const booking = await this.prisma.booking.findFirst({
      where: {
        workerUserId,
        shiftId: input.shiftId,
        status: { in: ["CONFIRMED", "CHECKED_IN"] },
      },
      include: { shift: { select: { checkInCode: true, endsAt: true } } },
    });
    if (booking === null) {
      throw attendanceProblem(
        404,
        ATTENDANCE_CODES.BOOKING_NOT_FOUND,
        `you have no booking on shift ${input.shiftId}`,
      );
    }
    if (this.rateLimit !== null) {
      const allowed = await this.rateLimit.consume(
        `attendance:checkin:${workerUserId}:${input.shiftId}`,
        CHECK_IN_ATTEMPT_LIMIT,
        CHECK_IN_ATTEMPT_WINDOW_SECONDS,
      );
      if (!allowed) {
        throw new HttpException(
          { code: "RATE_LIMITED", message: "too many check-in attempts, try again later" },
          429,
        );
      }
    }
    if (booking.shift.checkInCode === null || booking.shift.checkInCode !== input.code) {
      throw attendanceProblem(403, ATTENDANCE_CODES.WRONG_CODE, "the check-in code is wrong");
    }
    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { bookingId: booking.id },
    });
    if (existing !== null && existing.status !== "CHECKED_IN") {
      throw attendanceProblem(409, ATTENDANCE_CODES.ALREADY_COMPLETED, "attendance is already closed");
    }
    if (existing !== null) {
      return { attendanceId: existing.id };
    }

    const record = await this.prisma.attendanceRecord.create({
      data: {
        bookingId: booking.id,
        workerUserId,
        status: "CHECKED_IN",
        checkedInAt: new Date(),
      },
    });

    await this.bookings?.recordAttendanceOutcome(booking.id, "CHECKED_IN");

    // Wage protection: enqueue the silence watchdog — if nobody approves by
    // shift end + grace, ops review the record (ADR 0008).
    await this.queue.enqueue({
      taskType: AUTO_REVIEW_TASK_TYPE,
      refId: String(record.id),
      payload: { attendanceId: record.id },
      runAfter: new Date(booking.shift.endsAt.getTime() + AUTO_REVIEW_GRACE_MS),
    });

    await this.audit.record({
      actorUserId: workerUserId,
      action: "attendance.check_in",
      entityType: "attendance",
      entityId: String(record.id),
      after: { bookingId: booking.id },
      requestId,
    });
    return { attendanceId: record.id };
  }

  async checkOut(workerUserId: number, attendanceId: number, requestId: string): Promise<void> {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
    });
    if (record === null || record.workerUserId !== workerUserId) {
      throw attendanceProblem(404, ATTENDANCE_CODES.NOT_YOURS, "no such attendance record");
    }
    if (record.status !== "CHECKED_IN") {
      throw attendanceProblem(409, ATTENDANCE_CODES.ALREADY_COMPLETED, "attendance is already closed");
    }
    await this.prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: { status: "COMPLETED", checkedOutAt: new Date() },
    });
    await this.bookings?.recordAttendanceOutcome(record.bookingId, "COMPLETED");
    await this.audit.record({
      actorUserId: workerUserId,
      action: "attendance.check_out",
      entityType: "attendance",
      entityId: String(attendanceId),
      requestId,
    });
  }

  /** Supervisor/ops approval — the trigger for undisputed payout eligibility.
   *  Wires the accrual (audit #2): approval posts the worker's payable.
   *  Enforces tenant ownership (audit #5): only the posting business or staff. */
  async approve(
    approverId: number,
    attendanceId: number,
    requestId: string,
  ): Promise<void> {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
      include: {
        booking: {
          include: {
            shift: {
              include: { job: { select: { businessId: true, status: true } } },
            },
          },
        },
      },
    });
    if (record === null) {
      throw attendanceProblem(404, ATTENDANCE_CODES.NOT_YOURS, "no such attendance record");
    }
    await this.assertMayManage(approverId, record.booking.shift.job.businessId);
    if (record.status !== "COMPLETED" && record.status !== "CHECKED_IN") {
      throw attendanceProblem(409, "NOT_APPROVABLE", `cannot approve a ${record.status} record`);
    }

    await this.prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: { approvedById: approverId, approvedAt: new Date(), needsReview: false },
    });
    await this.audit.record({
      actorUserId: approverId,
      action: "attendance.approve",
      entityType: "attendance",
      entityId: String(attendanceId),
      requestId,
    });

    // Wire the accrual (audit #2): approval moves escrow → worker payable.
    if (this.payments !== null && record.booking.amountPaise !== null) {
      const businessProfileId = record.booking.shift.job.businessId;
      if (businessProfileId !== null) {
        await this.payments.accrueForAttendance({
          attendanceId,
          bookingId: record.bookingId,
          workerUserId: record.workerUserId,
          businessProfileId,
          amountPaise: record.booking.amountPaise,
        });
      }
    }
  }

  /** Corrections are audited PATCHes — records are never silently rewritten. */
  async correct(
    correctorId: number,
    attendanceId: number,
    input: { status: "COMPLETED" | "NO_SHOW" | "DISPUTED"; correctionNote: string },
    requestId: string,
  ): Promise<void> {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
      include: { booking: { include: { shift: { include: { job: true } } } } },
    });
    if (record === null) {
      throw attendanceProblem(404, ATTENDANCE_CODES.NOT_YOURS, "no such attendance record");
    }
    await this.assertMayManage(correctorId, record.booking.shift.job.businessId);
    const before = toLoggable(record);
    const after = await this.prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: { status: input.status, correctionNote: input.correctionNote },
    });
    if (input.status !== "DISPUTED") {
      await this.bookings?.recordAttendanceOutcome(record.bookingId, input.status);
    }
    await this.audit.record({
      actorUserId: correctorId,
      action: "attendance.correct",
      entityType: "attendance",
      entityId: String(attendanceId),
      before,
      after: toLoggable(after),
      requestId,
    });
  }

  /**
   * Tenant isolation: a business may only act on attendance for its own jobs.
   * Staff roles are gated by the controller. 404, so ids are not confirmed.
   */
  private async assertMayManage(actorId: number, jobBusinessId: number | null): Promise<void> {
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: { role: true, businessProfile: { select: { id: true } } },
    });
    if (actor?.role !== "BUSINESS") {
      return;
    }
    if (jobBusinessId === null || actor.businessProfile?.id !== jobBusinessId) {
      throw attendanceProblem(404, ATTENDANCE_CODES.NOT_YOURS, "no such attendance record");
    }
  }

  /** The silence watchdog (queue handler): flag for ops review, pay on time. */
  async runAutoReview(attendanceId: number): Promise<void> {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: attendanceId },
    });
    if (record === null || record.approvedAt !== null || record.status !== "COMPLETED") {
      return;
    }
    await this.prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: { needsReview: true },
    });
    await this.audit.record({
      actorUserId: null,
      action: "attendance.auto_review",
      entityType: "attendance",
      entityId: String(attendanceId),
      after: { needsReview: true },
      requestId: "queue",
    });
  }

  /** The worker's own attendance history (Money tab source). */
  async myAttendance(workerUserId: number, limit: number) {
    const rows = await this.prisma.attendanceRecord.findMany({
      where: { workerUserId },
      orderBy: { id: "desc" },
      take: limit,
      include: {
        booking: {
          include: { shift: { include: { job: { select: { title: true } } } } },
        },
      },
    });
    return {
      items: rows.map((row) => ({
        attendanceId: row.id,
        title: row.booking.shift.job.title,
        status: row.status,
        approved: row.approvedAt !== null,
        needsReview: row.needsReview,
        checkedInAt: row.checkedInAt?.toISOString() ?? null,
        checkedOutAt: row.checkedOutAt?.toISOString() ?? null,
      })),
    };
  }
}

function toLoggable(record: Prisma.AttendanceRecordGetPayload<Record<string, never>>): Prisma.InputJsonValue {
  return {
    id: record.id,
    status: record.status,
    needsReview: record.needsReview,
    approvedAt: record.approvedAt?.toISOString() ?? null,
  };
}
