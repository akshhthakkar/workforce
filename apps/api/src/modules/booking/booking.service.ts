import { Inject, Injectable } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { NotificationService } from "../notifications/notification.service";
import { AuditService } from "../platform/audit.service";
import { RateLimitService } from "../platform/rate-limit.service";
import { bookingProblem, BOOKING_CODES, shiftEarningsPaise } from "./booking-core";
import { checkInstantBookingEligibility, BOOKING_CODES_ELIGIBILITY } from "./booking-eligibility";
import { findBackupCandidate, REPLACEMENT_WINDOW_MS } from "./backup-pool-automation";

/** Row shape read inside the FOR UPDATE lock. */
interface LockedShiftRow {
  id: number;
  job_id: number;
  starts_at: Date;
  ends_at: Date;
  slots_total: number;
  slots_filled: number;
}

/**
 * The booking engine (plan v2, invariants #1-#3):
 *
 * - Invariant #1 (no overbooking): the shift row is locked with
 *   SELECT … FOR UPDATE, the open slot is re-checked, and the booking is
 *   created with the slot increment in ONE transaction. Two workers racing
 *   for the last slot serialize on the row lock; exactly one wins.
 * - Invariant #2 (no double-booked worker): the database's exclusion
 *   constraint on (worker_user_id, shift_range) rejects overlapping
 *   CONFIRMED bookings — this service translates that violation into a
 *   clean 409 OVERLAP problem.
 * - Invariant #3 (idempotency): every booking carries a unique
 *   idempotency key; replays return the original booking instead of a new
 *   one.
 *
 * No other code path may write bookings or shift slot counts (AGENTS.md).
 */
@Injectable()
export class BookingService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly rateLimit: RateLimitService,
    // Stage 4 reminders, constructor-injected from the global NotificationModule.
    // The null default keeps the invariant suites (which construct this service
    // directly with `new` and never exercise reminders) dependency-free; the
    // app always injects the real instance.
    @Inject(NotificationService) private readonly notifications: NotificationService | null = null,
  ) {}

  async instantBook(
    workerUserId: number,
    input: { shiftId: number; idempotencyKey: string },
    requestId: string,
  ): Promise<{ bookingId: number; status: string }> {
    // Stage 5 eligibility gate (plan v2): workers below the threshold must
    // apply; the business reviews before approval.
    const eligibility = await checkInstantBookingEligibility(this.prisma, workerUserId);
    if (!eligibility.eligible) {
      throw bookingProblem(
        403,
        BOOKING_CODES_ELIGIBILITY.NOT_ELIGIBLE,
        eligibility.reason ?? "you are not yet eligible for instant booking — apply instead",
      );
    }

    const allowed = await this.rateLimit.consume(
      `booking:instant:${workerUserId}`,
      30,
      60 * 60,
    );
    if (!allowed) {
      throw bookingProblem(429, "RATE_LIMITED", "too many booking attempts, slow down");
    }

    const { bookingId, status, shiftStart } = await this.bookInsideTransaction({
      workerUserId,
      shiftId: input.shiftId,
      idempotencyKey: input.idempotencyKey,
    });

    await this.audit.record({
      actorUserId: workerUserId,
      action: "booking.create",
      entityType: "booking",
      entityId: String(bookingId),
      after: { shiftId: input.shiftId, status },
      requestId,
    });

    // Day-before reminder (Stage 4): scheduled through the queue outbox and
    // idempotent per booking. The handler re-checks the booking at fire time,
    // so a cancellation between booking and reminder day is honored.
    if (this.notifications !== null) {
      await this.notifications.enqueueShiftReminder(bookingId, shiftStart);
    }
    return { bookingId, status };
  }

  /**
   * Applications: a worker asks for a slot; the business approves or
   * rejects. Approval runs the same locked booking transaction as instant
   * booking, so applications can never bypass the slot invariant.
   */
  async apply(
    workerUserId: number,
    shiftId: number,
    requestId: string,
  ): Promise<{ applicationId: number }> {
    const shift = await this.prisma.shift.findUnique({
      where: { id: shiftId },
      include: { job: { select: { status: true } } },
    });
    if (shift === null || shift.job.status !== "APPROVED" || shift.startsAt <= new Date()) {
      throw bookingProblem(404, BOOKING_CODES.SHIFT_NOT_FOUND, `no open shift ${shiftId}`);
    }

    try {
      const application = await this.prisma.application.create({
        data: { shiftId, workerUserId, status: "PENDING" },
      });
      await this.audit.record({
        actorUserId: workerUserId,
        action: "application.create",
        entityType: "application",
        entityId: String(application.id),
        after: { shiftId, status: "PENDING" },
        requestId,
      });
      return { applicationId: application.id };
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw bookingProblem(
          409,
          "ALREADY_APPLIED",
          "you already have an application for this shift",
        );
      }
      throw error;
    }
  }

  async decideApplication(
    deciderBusinessUserId: number,
    applicationId: number,
    approve: boolean,
    requestId: string,
  ): Promise<{ bookingId: number | null }> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
    });
    if (application === null || application.status !== "PENDING") {
      throw bookingProblem(404, "APPLICATION_NOT_FOUND", `no pending application ${applicationId}`);
    }
    const shift = await this.prisma.shift.findUnique({
      where: { id: application.shiftId },
      select: { jobId: true },
    });
    if (shift === null) {
      throw bookingProblem(404, BOOKING_CODES.SHIFT_NOT_FOUND, "the shift no longer exists");
    }
    const job = await this.prisma.job.findUnique({
      where: { id: shift.jobId },
      select: { businessId: true },
    });
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: deciderBusinessUserId },
      select: { id: true },
    });
    if (job === null || job.businessId === null || profile === null || job.businessId !== profile.id) {
      throw bookingProblem(403, BOOKING_CODES.ROLE_MISMATCH, "only the posting business can decide applications");
    }

    if (!approve) {
      await this.prisma.application.update({
        where: { id: applicationId },
        data: { status: "REJECTED" },
      });
      await this.audit.record({
        actorUserId: deciderBusinessUserId,
        action: "application.reject",
        entityType: "application",
        entityId: String(applicationId),
        requestId,
      });
      return { bookingId: null };
    }

    // Approval books the worker through the same locked path as instant
    // booking; a full shift fails cleanly and the application stays PENDING.
    const booking = await this.bookInsideTransaction({
      workerUserId: application.workerUserId,
      shiftId: application.shiftId,
      idempotencyKey: `application-${applicationId}`,
    });
    await this.prisma.application.update({
      where: { id: applicationId },
      data: { status: "APPROVED" },
    });
    await this.audit.record({
      actorUserId: deciderBusinessUserId,
      action: "application.approve",
      entityType: "application",
      entityId: String(applicationId),
      after: { bookingId: booking.bookingId },
      requestId,
    });
    return { bookingId: booking.bookingId };
  }

  async cancel(
    workerUserId: number,
    bookingId: number,
    requestId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id: bookingId } });
      if (booking === null || booking.workerUserId !== workerUserId) {
        throw bookingProblem(404, "BOOKING_NOT_FOUND", `no booking ${bookingId}`);
      }
      if (booking.status !== "CONFIRMED") {
        throw bookingProblem(409, "NOT_CANCELABLE", "only confirmed bookings can be cancelled");
      }
      // Re-check the exclusion constraint semantics: freeing the slot must
      // not strand the worker if they already hold another booking — n/a
      // here; cancellation only frees capacity.
      await tx.$queryRaw`SELECT id FROM shifts WHERE id = ${booking.shiftId} FOR UPDATE`;
      // Re-check under the shift lock: of two concurrent cancels only one
      // may free the slot.
      const cancelled = await tx.booking.updateMany({
        where: { id: bookingId, status: "CONFIRMED" },
        data: { status: "CANCELLED" },
      });
      if (cancelled.count === 0) {
        throw bookingProblem(409, "NOT_CANCELABLE", "only confirmed bookings can be cancelled");
      }
      await tx.shift.update({
        where: { id: booking.shiftId },
        data: { slotsFilled: { decrement: 1 } },
      });
    });
    await this.audit.record({
      actorUserId: workerUserId,
      action: "booking.cancel",
      entityType: "booking",
      entityId: String(bookingId),
      requestId,
    });

    // Stage 5 backup-pool automation: if the shift starts within 24h,
    // try to fill the freed slot from the pool automatically.
    const cancelled = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: { shiftId: true, shift: { select: { startsAt: true } } },
    });
    if (
      cancelled !== null &&
      cancelled.shift.startsAt.getTime() - Date.now() < REPLACEMENT_WINDOW_MS &&
      cancelled.shift.startsAt.getTime() > Date.now()
    ) {
      const candidate = await findBackupCandidate(
        this.prisma,
        cancelled.shiftId,
        workerUserId,
      );
      if (candidate !== null) {
        try {
          await this.bookInsideTransaction({
            workerUserId: candidate.userId,
            shiftId: cancelled.shiftId,
            idempotencyKey: `auto-replace-${bookingId}-${candidate.userId}`,
          });
          await this.audit.record({
            actorUserId: null,
            action: "booking.auto_replace",
            entityType: "booking",
            entityId: String(bookingId),
            after: { replacementWorker: candidate.fullName },
            requestId: "auto-replacement",
          });
        } catch {
          // The candidate was double-booked or the shift filled — the slot
          // stays open for manual replacement through the ops console.
        }
      }
    }
  }

  /**
   * Mirrors an attendance outcome onto the booking. Lives here because no
   * other module may write bookings. Cancelled bookings are never revived.
   */
  async recordAttendanceOutcome(
    bookingId: number,
    status: "CHECKED_IN" | "COMPLETED" | "NO_SHOW",
  ): Promise<void> {
    await this.prisma.booking.updateMany({
      where: { id: bookingId, status: { not: "CANCELLED" } },
      data: { status },
    });
  }

  /** The locked, single-path booking transaction (invariant #1). */
  private async bookInsideTransaction(input: {
    workerUserId: number;
    shiftId: number;
    idempotencyKey: string;
  }): Promise<{ bookingId: number; status: string; shiftStart: Date }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Invariant #3: replays return the original booking.
        const replay = await tx.booking.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: { id: true, status: true, shiftStart: true, shiftId: true, workerUserId: true },
        });
        if (replay !== null) {
          if (replay.workerUserId !== input.workerUserId || replay.shiftId !== input.shiftId) {
            throw bookingProblem(
              409,
              "IDEMPOTENCY_KEY_REUSED",
              "this Idempotency-Key was already used for a different booking",
            );
          }
          return { bookingId: replay.id, status: replay.status, shiftStart: replay.shiftStart };
        }

        const existing = await tx.booking.findUnique({
          where: { shiftId_workerUserId: { shiftId: input.shiftId, workerUserId: input.workerUserId } },
          select: { id: true, status: true },
        });
        if (existing !== null) {
          throw bookingProblem(409, BOOKING_CODES.ALREADY_BOOKED, "you are already booked on this shift");
        }

        // Invariant #1: serialize all slot claims on the shift row itself.
        const locked = await tx.$queryRaw<LockedShiftRow[]>`
          SELECT id, job_id, starts_at, ends_at, slots_total, slots_filled
          FROM shifts WHERE id = ${input.shiftId} FOR UPDATE
        `;
        const shift = locked.at(0);
        if (shift === undefined) {
          throw bookingProblem(404, BOOKING_CODES.SHIFT_NOT_FOUND, `no shift ${input.shiftId}`);
        }
        if (shift.slots_filled >= shift.slots_total) {
          throw bookingProblem(409, BOOKING_CODES.SHIFT_FULL, "the shift has no open slots");
        }

        const job = await tx.job.findUnique({
          where: { id: shift.job_id },
          select: { status: true, payPaisePerHour: true },
        });
        if (job === null || job.status !== "APPROVED") {
          throw bookingProblem(403, BOOKING_CODES.SHIFT_NOT_OPEN, "this job is not open for booking");
        }
        if (shift.starts_at.getTime() <= Date.now()) {
          throw bookingProblem(403, BOOKING_CODES.SHIFT_NOT_OPEN, "this shift has already started");
        }

        const booking = await tx.booking.create({
          data: {
            shiftId: shift.id,
            workerUserId: input.workerUserId,
            status: "CONFIRMED",
            shiftStart: shift.starts_at,
            shiftEnd: shift.ends_at,
            amountPaise: shiftEarningsPaise(job.payPaisePerHour, shift.starts_at, shift.ends_at),
            idempotencyKey: input.idempotencyKey,
          },
          select: { id: true, status: true, shiftStart: true },
        });

        await tx.shift.update({
          where: { id: shift.id },
          data: { slotsFilled: { increment: 1 } },
        });
        return {
          bookingId: booking.id,
          status: booking.status,
          shiftStart: booking.shiftStart,
        };
      });
    } catch (error) {
      // Invariant #2: the database exclusion constraint is the final guard —
      // translate its violation into a clean problem.
      if (isOverlapViolation(error)) {
        throw bookingProblem(
          409,
          BOOKING_CODES.OVERLAP,
          "you already have a confirmed shift that overlaps this time",
        );
      }
      throw error;
    }
  }
}

function isOverlapViolation(error: unknown): boolean {
  const CONSTRAINT = "bookings_no_overlapping_confirmed_shifts";
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const cause = error.meta?.cause;
    if (typeof cause === "string") {
      return cause.includes(CONSTRAINT);
    }
    return JSON.stringify(error.meta ?? {}).includes(CONSTRAINT);
  }
  if (error instanceof Prisma.PrismaClientUnknownRequestError) {
    return error.message.includes(CONSTRAINT);
  }
  return false;
}

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2002" || (typeof error.meta?.cause === "string" && error.meta.cause.includes("unique")))
  );
}
