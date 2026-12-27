import { Inject, Injectable } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import type { AuditService } from "../platform/audit.service";
import type { JobsService } from "../jobs/jobs.service";
import type { BookingService } from "../booking/booking.service";
import { QUEUE_PORT, type QueuePort } from "../../queue/queue.service";
import {
  STAFFING_CODES,
  staffingProblem,
} from "./staffing-core";
import type { StaffingRequestInput } from "./staffing.dto";

/**
 * Managed staffing (plan v2 Stage 4): the business describes the need, ops
 * quote, approval generates the job + shifts through the same shared model,
 * and the replacement flow pulls from the backup pool (opt-in) without
 * touching earned wages.
 */
@Injectable()
export class StaffingService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
    private readonly booking: BookingService,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
  ) {}

  /** A business requests managed staffing. */
  async request(
    businessUserId: number,
    input: StaffingRequestInput,
    requestId: string,
  ): Promise<{ orderId: number }> {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw staffingProblem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }

    const order = await this.prisma.staffingOrder.create({
      data: {
        businessProfileId: profile.id,
        title: input.title,
        description: input.description,
        venueName: input.venueName,
        venueArea: input.venueArea,
        venueLat: new Prisma.Decimal(input.venueLat),
        venueLng: new Prisma.Decimal(input.venueLng),
        payPaisePerHour: BigInt(input.payRupeesPerHour * 100),
        slotsTotal: input.slotsTotal,
        shiftsPerDay: input.shiftsPerDay,
        days: input.days,
        status: "REQUESTED",
      },
    });
    await this.audit.record({
      actorUserId: businessUserId,
      action: "staffing_order.request",
      entityType: "staffing_order",
      entityId: String(order.id),
      after: { title: order.title, slotsTotal: order.slotsTotal },
      requestId,
    });
    return { orderId: order.id };
  }

  /** Ops quotes the order (pay + managed staffing fee). */
  async quote(
    opsUserId: number,
    orderId: number,
    quotedPaise: bigint,
    requestId: string,
  ): Promise<void> {
    const order = await this.prisma.staffingOrder.findUnique({ where: { id: orderId } });
    if (order === null || order.status !== "REQUESTED") {
      throw staffingProblem(404, STAFFING_CODES.NOT_QUOTED, `order ${orderId} is not awaiting a quote`);
    }
    await this.prisma.staffingOrder.update({
      where: { id: orderId },
      data: { status: "QUOTED", quotedPaise },
    });
    await this.audit.record({
      actorUserId: opsUserId,
      action: "staffing_order.quote",
      entityType: "staffing_order",
      entityId: String(orderId),
      after: { quotedPaise: quotedPaise.toString() },
      requestId,
    });
  }

  /** Business approves the quote → ops generate the job + shifts. */
  async approve(
    businessUserId: number,
    orderId: number,
    requestId: string,
  ): Promise<{ jobId: number | null }> {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    const order = await this.prisma.staffingOrder.findUnique({ where: { id: orderId } });
    if (
      profile === null ||
      order === null ||
      order.businessProfileId !== profile.id
    ) {
      throw staffingProblem(403, STAFFING_CODES.NOT_YOURS, `order ${orderId} is not yours`);
    }
    if (order.status !== "QUOTED") {
      throw staffingProblem(409, STAFFING_CODES.ALREADY_DECIDED, "this order is not awaiting your approval");
    }

    // Generate the job and shifts through the same shared model.
    const { jobId } = await this.jobs.createJob(
      businessUserId,
      {
        title: order.title,
        description: order.description,
        venueName: order.venueName,
        venueArea: order.venueArea,
        venueLat: Number(order.venueLat),
        venueLng: Number(order.venueLng),
        payRupeesPerHour: Number(order.payPaisePerHour) / 100,
        shifts: this.generateShifts(order),
      },
      requestId,
    );

    await this.prisma.staffingOrder.update({
      where: { id: orderId },
      data: { status: "APPROVED", jobId, approvedById: businessUserId, approvedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: businessUserId,
      action: "staffing_order.approve",
      entityType: "staffing_order",
      entityId: String(orderId),
      after: { jobId },
      requestId,
    });
    return { jobId };
  }

  /** Reject a quoted order. */
  async reject(
    businessUserId: number,
    orderId: number,
    requestId: string,
  ): Promise<void> {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    const order = await this.prisma.staffingOrder.findUnique({ where: { id: orderId } });
    if (profile === null || order === null || order.businessProfileId !== profile.id) {
      throw staffingProblem(403, STAFFING_CODES.NOT_YOURS, `order ${orderId} is not yours`);
    }
    if (order.status !== "QUOTED") {
      throw staffingProblem(409, STAFFING_CODES.ALREADY_DECIDED, "this order is not awaiting your decision");
    }
    await this.prisma.staffingOrder.update({
      where: { id: orderId },
      data: { status: "REJECTED" },
    });
    await this.audit.record({
      actorUserId: businessUserId,
      action: "staffing_order.reject",
      entityType: "staffing_order",
      entityId: String(orderId),
      requestId,
    });
  }

  /** The business's staffing orders. */
  async myOrders(businessUserId: number) {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw staffingProblem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }
    const rows = await this.prisma.staffingOrder.findMany({
      where: { businessProfileId: profile.id },
      orderBy: { id: "desc" },
      take: 25,
    });
    return {
      items: rows.map((row) => ({
        orderId: row.id,
        title: row.title,
        status: row.status,
        slotsTotal: row.slotsTotal,
        days: row.days,
        quotedRupees: row.quotedPaise === null ? null : Number(row.quotedPaise) / 100,
        jobId: row.jobId,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /** The ops staffing queue: orders awaiting a quote, a decision, or both. */
  async ordersForOps() {
    const rows = await this.prisma.staffingOrder.findMany({
      where: { status: { in: ["REQUESTED", "QUOTED", "APPROVED"] } },
      orderBy: { id: "desc" },
      take: 50,
    });
    return {
      items: rows.map((row) => ({
        orderId: row.id,
        title: row.title,
        status: row.status,
        venueArea: row.venueArea,
        payRupeesPerHour: Number(row.payPaisePerHour) / 100,
        slotsTotal: row.slotsTotal,
        shiftsPerDay: row.shiftsPerDay,
        days: row.days,
        quotedRupees: row.quotedPaise === null ? null : Number(row.quotedPaise) / 100,
        jobId: row.jobId,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Replacement: cancel the current booking, pull a backup-pool worker onto
   * the shift through the same locked path. Earned wages are untouched —
   * the cancellation only frees the slot; the payout is unaffected.
   */
  async replace(
    opsUserId: number,
    bookingId: number,
    requestId: string,
  ): Promise<{ newBookingId: number | null }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { shift: { select: { id: true, startsAt: true, endsAt: true, slotsTotal: true, slotsFilled: true } } },
    });
    if (booking === null || booking.status !== "CONFIRMED") {
      throw staffingProblem(404, STAFFING_CODES.ORDER_NOT_FOUND, `no confirmed booking ${bookingId}`);
    }

    // Cancel the current booking ONCE before trying candidates (audit #8):
    // cancelling inside the loop destroys the booking on the first failure.
    await this.booking.cancel(booking.workerUserId, bookingId, requestId);

    // Find a backup-pool worker (opt-in only) who is not the current one and
    // is not double-booked (the exclusion constraint backstops this).
    const candidates = await this.prisma.workerProfile.findMany({
      where: { userId: { not: booking.workerUserId }, backupPool: true },
      select: { userId: true, fullName: true },
      take: 50,
    });
    for (const candidate of candidates) {
      try {
        const newBooking = await this.booking.instantBook(
          candidate.userId,
          { shiftId: booking.shiftId, idempotencyKey: `replacement-${bookingId}-${candidate.userId}` },
          requestId,
        );
        await this.audit.record({
          actorUserId: opsUserId,
          action: "staffing_order.replace",
          entityType: "booking",
          entityId: String(bookingId),
          after: { newBookingId: newBooking.bookingId, replacementWorker: candidate.fullName },
          requestId,
        });
        return { newBookingId: newBooking.bookingId };
      } catch (error) {
        // Only skip on overlap/full — rethrow anything else (audit #15).
        if (
          error instanceof Error &&
          (error.message.includes("OVERLAP") || error.message.includes("ALREADY_BOOKED"))
        ) {
          continue;
        }
        throw error;
      }
    }
    throw staffingProblem(409, STAFFING_CODES.NO_REPLACEMENT, "no available backup worker found");
  }

  private generateShifts(order: {
    shiftsPerDay: number;
    days: number;
    slotsTotal: number;
  }): Array<{ startsAt: string; endsAt: string; slotsTotal: number }> {
    const shifts: Array<{ startsAt: string; endsAt: string; slotsTotal: number }> = [];
    const baseHour = 18; // 6 pm start
    const shiftLengthHours = 5;
    for (let day = 0; day < order.days; day += 1) {
      for (let shiftIndex = 0; shiftIndex < order.shiftsPerDay; shiftIndex += 1) {
        const start = new Date();
        start.setDate(start.getDate() + 7 + day);
        start.setHours(baseHour + shiftIndex * shiftLengthHours, 0, 0, 0);
        const end = new Date(start.getTime() + shiftLengthHours * 60 * 60 * 1000);
        shifts.push({
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          slotsTotal: order.slotsTotal,
        });
      }
    }
    return shifts;
  }
}
