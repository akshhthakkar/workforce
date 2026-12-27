import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { CurrentIdentity, RequestId, Roles } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { generateCheckInCode } from "../attendance/attendance-core";
import { applySchema, jobFeedQuerySchema } from "../jobs/jobs.dto";
import { BookingService } from "./booking.service";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({
    message,
    error: "Bad Request",
    statusCode: 400,
  });
}

function requirePositiveInt(value: string, name: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest(`${name} must be a positive integer`);
  }
  return parsed;
}

function requireWorker(identity: AuthIdentity): number {
  if (identity.appUser === null) {
    throw badRequest("complete your worker profile first");
  }
  return identity.appUser.id;
}

/** Worker booking surface: instant booking, applications, cancellation. */
@Roles("WORKER")
@Controller()
export class WorkerBookingsController {
  constructor(
    private readonly booking: BookingService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  @Post("bookings/instant")
  async instantBook(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    const workerUserId = requireWorker(identity);
    if (idempotencyKey === undefined || !/^[A-Za-z0-9_-]{8,64}$/.test(idempotencyKey)) {
      throw badRequest("Idempotency-Key header is required (8-64 url-safe characters)");
    }
    const parsed = applySchema.safeParse(body);
    if (!parsed.success) {
      throw badRequest("shiftId must be a positive integer");
    }
    return this.booking.instantBook(
      workerUserId,
      { shiftId: parsed.data.shiftId, idempotencyKey },
      requestId,
    );
  }

  @Post("applications")
  async apply(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    const workerUserId = requireWorker(identity);
    const parsed = applySchema.safeParse(body);
    if (!parsed.success) {
      throw badRequest("shiftId must be a positive integer");
    }
    return this.booking.apply(workerUserId, parsed.data.shiftId, requestId);
  }

  @Post("bookings/:id/cancel")
  async cancel(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    const workerUserId = requireWorker(identity);
    const bookingId = requirePositiveInt(idParam, "id");
    await this.booking.cancel(workerUserId, bookingId, requestId);
    return { ok: true };
  }

  /** Confirmed bookings, soonest first — the worker's "My shifts" view. */
  @Get("bookings/mine")
  async mine(@CurrentIdentity() identity: AuthIdentity, @Query() query: unknown) {
    const workerUserId = requireWorker(identity);
    const parsed = jobFeedQuerySchema.safeParse(query ?? {});
    const limit = parsed.success ? parsed.data.limit : 25;

    const bookings = await this.prisma.booking.findMany({
      where: { workerUserId, status: { in: ["CONFIRMED", "CHECKED_IN"] } },
      orderBy: { shiftStart: "asc" },
      take: limit,
      include: {
        shift: { include: { job: { select: { title: true, venueName: true, venueArea: true } } } },
        attendance: { select: { id: true } },
      },
    });
    return {
      items: bookings.map((booking) => ({
        bookingId: booking.id,
        shiftId: booking.shiftId,
        status: booking.status,
        attendanceId: booking.attendance?.id ?? null,
        title: booking.shift.job.title,
        // Confirmed workers see the exact venue: masking ends at confirmation.
        venueName: booking.shift.job.venueName,
        venueArea: booking.shift.job.venueArea,
        startsAt: booking.shiftStart.toISOString(),
        endsAt: booking.shiftEnd.toISOString(),
        earningsRupees: booking.amountPaise === null ? null : Number(booking.amountPaise) / 100,
      })),
    };
  }
}

/** Business side: application decisions and the job roster. */
@Roles("BUSINESS")
@Controller()
export class BusinessBookingsController {
  constructor(
    private readonly booking: BookingService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  @Post("applications/:id/decision")
  async decide(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const applicationId = requirePositiveInt(idParam, "id");
    const parsed = z.object({ approve: z.boolean() }).safeParse(body);
    if (!parsed.success) {
      throw badRequest("approve must be true or false");
    }
    return this.booking.decideApplication(
      identity.appUser.id,
      applicationId,
      parsed.data.approve,
      requestId,
    );
  }

  /** The business roster for one of its jobs: confirmed workers per shift. */
  @Get("jobs/:id/roster")
  async roster(@CurrentIdentity() identity: AuthIdentity, @Param("id") idParam: string) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const jobId = requirePositiveInt(idParam, "id");

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { businessId: true },
    });
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: identity.appUser.id },
      select: { id: true },
    });
    if (job === null || job.businessId === null || profile === null || job.businessId !== profile.id) {
      throw badRequest(`job ${jobId} is not yours`);
    }

    // Shifts created before codes were assigned get one on first roster view.
    const uncoded = await this.prisma.shift.findMany({
      where: { jobId, checkInCode: null },
      select: { id: true },
    });
    for (const shift of uncoded) {
      await this.prisma.shift.updateMany({
        where: { id: shift.id, checkInCode: null },
        data: { checkInCode: generateCheckInCode() },
      });
    }

    const bookings = await this.prisma.booking.findMany({
      where: { shift: { jobId }, status: { in: ["CONFIRMED", "CHECKED_IN", "COMPLETED"] } },
      orderBy: { shiftStart: "asc" },
      include: {
        shift: { select: { id: true, startsAt: true, checkInCode: true } },
        attendance: { select: { id: true, status: true, approvedAt: true } },
      },
      take: 1000,
    });
    const workerIds = [...new Set(bookings.map((booking) => booking.workerUserId))];
    const workers = await this.prisma.workerProfile.findMany({
      where: { userId: { in: workerIds } },
      select: { userId: true, fullName: true, phone: true },
    });
    const workerById = new Map(workers.map((worker) => [worker.userId, worker]));

    return {
      items: bookings.map((booking) => ({
        bookingId: booking.id,
        shiftId: booking.shiftId,
        startsAt: booking.shiftStart.toISOString(),
        status: booking.status,
        checkInCode: booking.shift.checkInCode,
        attendanceId: booking.attendance?.id ?? null,
        attendanceStatus: booking.attendance?.status ?? null,
        attendanceApproved: (booking.attendance?.approvedAt ?? null) !== null,
        workerName: workerById.get(booking.workerUserId)?.fullName ?? "unknown",
        workerPhone: workerById.get(booking.workerUserId)?.phone ?? "",
      })),
    };
  }
}
