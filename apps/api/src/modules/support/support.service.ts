import { HttpException, Inject, Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import type { AuditService } from "../platform/audit.service";

function supportProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/** Ratings window: 48 hours post-completion (plan v2). */
export const RATING_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Support (plan v2 Stage 4): disputes on bookings, safety incidents,
 * ratings with a 48-hour window and appeal flow.
 */
@Injectable()
export class SupportService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async openDispute(
    raisedById: number,
    input: { bookingId: number; reason: string },
    requestId: string,
  ): Promise<{ disputeId: number }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: { shift: { include: { job: { select: { businessId: true } } } } },
    });
    if (booking === null) {
      throw supportProblem(404, "BOOKING_NOT_FOUND", `no booking ${input.bookingId}`);
    }
    // Tenant ownership (audit #6): only the booking's worker or the posting
    // business's staff can dispute it.
    const isWorker = booking.workerUserId === raisedById;
    if (!isWorker) {
      const profile = await this.prisma.businessProfile.findUnique({
        where: { userId: raisedById },
        select: { id: true },
      });
      const jobBusinessId = booking.shift.job.businessId;
      if (profile === null || jobBusinessId === null || profile.id !== jobBusinessId) {
        throw supportProblem(403, "NOT_YOURS", "you can only dispute your own bookings");
      }
    }
    const dispute = await this.prisma.dispute.create({
      data: { bookingId: input.bookingId, raisedById, reason: input.reason },
    });
    await this.audit.record({
      actorUserId: raisedById,
      action: "dispute.open",
      entityType: "dispute",
      entityId: String(dispute.id),
      after: { bookingId: input.bookingId, reason: input.reason },
      requestId,
    });
    return { disputeId: dispute.id };
  }

  async resolveDispute(
    resolverId: number,
    disputeId: number,
    input: { resolution: string; status: "RESOLVED_WORKER" | "RESOLVED_BUSINESS" | "RESOLVED_SPLIT" | "REJECTED" },
    requestId: string,
  ): Promise<void> {
    const dispute = await this.prisma.dispute.findUnique({ where: { id: disputeId } });
    if (dispute === null || dispute.status !== "OPEN") {
      throw supportProblem(404, "DISPUTE_NOT_FOUND", `no open dispute ${disputeId}`);
    }
    await this.prisma.dispute.update({
      where: { id: disputeId },
      data: {
        status: input.status,
        resolution: input.resolution,
        resolvedById: resolverId,
        resolvedAt: new Date(),
      },
    });
    await this.audit.record({
      actorUserId: resolverId,
      action: "dispute.resolve",
      entityType: "dispute",
      entityId: String(disputeId),
      after: { status: input.status, resolution: input.resolution },
      requestId,
    });
  }

  async reportIncident(
    reportedById: number,
    input: { bookingId: number | null; kind: string; description: string },
    requestId: string,
  ): Promise<{ incidentId: number }> {
    const incident = await this.prisma.incident.create({
      data: {
        reportedById,
        bookingId: input.bookingId,
        kind: input.kind,
        description: input.description,
      },
    });
    await this.audit.record({
      actorUserId: reportedById,
      action: "incident.report",
      entityType: "incident",
      entityId: String(incident.id),
      after: { kind: input.kind },
      requestId,
    });
    return { incidentId: incident.id };
  }

  async resolveIncident(
    resolverId: number,
    incidentId: number,
    requestId: string,
  ): Promise<void> {
    const incident = await this.prisma.incident.findUnique({ where: { id: incidentId } });
    if (incident === null || incident.status === "RESOLVED") {
      throw supportProblem(404, "INCIDENT_NOT_FOUND", `no open incident ${incidentId}`);
    }
    await this.prisma.incident.update({
      where: { id: incidentId },
      data: { status: "RESOLVED", resolvedById: resolverId, resolvedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: resolverId,
      action: "incident.resolve",
      entityType: "incident",
      entityId: String(incidentId),
      requestId,
    });
  }

  /** Businesses rate workers: 1-5 stars, 48-hour window post-completion. */
  async rate(
    businessUserId: number,
    input: { bookingId: number; stars: number; comment?: string },
    requestId: string,
  ): Promise<{ ratingId: number }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: input.bookingId },
      include: { shift: { include: { job: { select: { businessId: true } } } } },
    });
    if (booking === null) {
      throw supportProblem(404, "BOOKING_NOT_FOUND", `no booking ${input.bookingId}`);
    }
    const attendance = await this.prisma.attendanceRecord.findUnique({
      where: { bookingId: input.bookingId },
    });
    if (attendance === null || attendance.status !== "COMPLETED") {
      throw supportProblem(403, "NOT_COMPLETED", "you can only rate completed shifts");
    }
    if (
      attendance.checkedOutAt !== null &&
      Date.now() - attendance.checkedOutAt.getTime() > RATING_WINDOW_MS
    ) {
      throw supportProblem(403, "WINDOW_CLOSED", "the 48-hour rating window has closed");
    }
    if (input.stars < 1 || input.stars > 5) {
      throw supportProblem(400, "INVALID_STARS", "stars must be 1 to 5");
    }

    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw supportProblem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }

    // Tenant ownership (audit #7): only the posting business can rate the worker.
    const jobBusinessId = booking.shift.job.businessId;
    if (jobBusinessId === null || jobBusinessId !== profile.id) {
      throw supportProblem(403, "NOT_YOURS", "you can only rate workers on your own jobs");
    }

    // Duplicate rating → clean 409 (audit #20).
    const existing = await this.prisma.rating.findUnique({
      where: { bookingId: input.bookingId },
      select: { id: true },
    });
    if (existing !== null) {
      throw supportProblem(409, "ALREADY_RATED", "this booking has already been rated");
    }

    const rating = await this.createRating({
      bookingId: input.bookingId,
      workerUserId: booking.workerUserId,
      businessProfileId: profile.id,
      stars: input.stars,
      comment: input.comment ?? null,
    });
    await this.audit.record({
      actorUserId: businessUserId,
      action: "rating.create",
      entityType: "rating",
      entityId: String(rating.id),
      after: { stars: input.stars },
      requestId,
    });
    return { ratingId: rating.id };
  }

  /**
   * Creates the rating row. The unique constraint on booking_id is the final
   * guard against the race where two rate calls pass the duplicate pre-check
   * together — its violation is translated to the clean 409 (audit #20,
   * booking.service pattern).
   */
  private async createRating(input: {
    bookingId: number;
    workerUserId: number;
    businessProfileId: number;
    stars: number;
    comment: string | null;
  }): Promise<{ id: number }> {
    try {
      return await this.prisma.rating.create({ data: input });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw supportProblem(409, "ALREADY_RATED", "this booking has already been rated");
      }
      throw error;
    }
  }

  /** Workers appeal unfair ratings. */
  async appeal(
    workerUserId: number,
    ratingId: number,
    appealReason: string,
    requestId: string,
  ): Promise<void> {
    const rating = await this.prisma.rating.findUnique({ where: { id: ratingId } });
    if (rating === null || rating.workerUserId !== workerUserId) {
      throw supportProblem(404, "NOT_YOURS", `no rating ${ratingId} for you`);
    }
    await this.prisma.rating.update({
      where: { id: ratingId },
      data: { appealReason, appealedAt: new Date() },
    });
    await this.audit.record({
      actorUserId: workerUserId,
      action: "rating.appeal",
      entityType: "rating",
      entityId: String(ratingId),
      after: { appealReason },
      requestId,
    });
  }

  /** Open disputes + incidents for the ops queue. */
  async openIssues() {
    const disputes = await this.prisma.dispute.findMany({
      where: { status: "OPEN" },
      orderBy: { id: "desc" },
      take: 50,
      include: { booking: { include: { shift: { include: { job: { select: { title: true } } } } } } },
    });
    const incidents = await this.prisma.incident.findMany({
      where: { status: { not: "RESOLVED" } },
      orderBy: { id: "desc" },
      take: 50,
    });
    return {
      disputes: disputes.map((dispute) => ({
        disputeId: dispute.id,
        bookingId: dispute.bookingId,
        jobTitle: dispute.booking.shift.job.title,
        reason: dispute.reason,
        createdAt: dispute.createdAt.toISOString(),
      })),
      incidents: incidents.map((incident) => ({
        incidentId: incident.id,
        kind: incident.kind,
        description: incident.description,
        status: incident.status,
        createdAt: incident.createdAt.toISOString(),
      })),
    };
  }
}

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}
