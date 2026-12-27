import { HttpException, Inject, Injectable } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { AuditService } from "../platform/audit.service";
import { RateLimitService } from "../platform/rate-limit.service";
import { NotificationService } from "../notifications/notification.service";
import type { CreateJobInput, JobFeedQuery } from "./jobs.dto";
import { generateCheckInCode } from "../attendance/attendance-core";
import { shiftEarningsPaise } from "../booking/booking-core";

function problem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

const ALERT_BATCH_SIZE = 10;

interface FeedRow {
  id: number;
  title: string;
  venue_area: string;
  venue_lat: Prisma.Decimal;
  venue_lng: Prisma.Decimal;
  pay_paise_per_hour: bigint;
  next_start: Date;
  open_slots: bigint;
}

/**
 * Stage 2 jobs module: businesses post jobs with shifts; staff approve
 * before anything is publicly visible (listing safety, plan v2). The feed
 * serves APPROVED jobs with future open shifts — venue NAME is masked to
 * confirmed workers only, the area and coordinates are public.
 */
@Injectable()
export class JobsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly rateLimit: RateLimitService,
    // Stage 5 job alerts: the app injects the real instance from the global
    // NotificationModule; tests construct without it (null default).
    @Inject(NotificationService) private readonly notifications: NotificationService | null = null,
  ) {}

  async createJob(
    businessUserId: number,
    input: CreateJobInput,
    requestId: string,
  ): Promise<{ jobId: number }> {
    const allowed = await this.rateLimit.consume(
      `jobs:create:${businessUserId}`,
      20,
      60 * 60,
    );
    if (!allowed) {
      throw problem(429, "RATE_LIMITED", "too many job posts, try again later");
    }

    const business = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (business === null) {
      throw problem(403, "PROFILE_INCOMPLETE", "complete your business profile before posting jobs");
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const job = await tx.job.create({
        data: {
          businessId: business.id,
          title: input.title,
          description: input.description,
          venueName: input.venueName,
          venueArea: input.venueArea,
          venueLat: new Prisma.Decimal(input.venueLat),
          venueLng: new Prisma.Decimal(input.venueLng),
          payPaisePerHour: BigInt(input.payRupeesPerHour * 100),
          status: "SUBMITTED",
        },
      });
      await tx.shift.createMany({
        data: input.shifts.map((shift) => ({
          jobId: job.id,
          startsAt: new Date(shift.startsAt),
          endsAt: new Date(shift.endsAt),
          slotsTotal: shift.slotsTotal,
          slotsFilled: 0,
          checkInCode: generateCheckInCode(),
        })),
      });
      return job;
    });

    await this.audit.record({
      actorUserId: businessUserId,
      action: "job.create",
      entityType: "job",
      entityId: String(created.id),
      after: { title: created.title, shifts: input.shifts.length },
      requestId,
    });
    return { jobId: created.id };
  }

  /** Staff moderation: SUBMITTED → APPROVED/REJECTED, always audited.
   *  On approval, notifies workers in the area (Stage 5 job alerts). */
  async moderateJob(
    opsUserId: number,
    jobId: number,
    approved: boolean,
    requestId: string,
  ): Promise<void> {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (job === null || job.status !== "SUBMITTED") {
      throw problem(404, "JOB_NOT_FOUND", `no submitted job ${jobId} to moderate`);
    }
    await this.prisma.job.update({
      where: { id: jobId },
      data: { status: approved ? "APPROVED" : "REJECTED" },
    });
    await this.audit.record({
      actorUserId: opsUserId,
      action: approved ? "job.approve" : "job.reject",
      entityType: "job",
      entityId: String(jobId),
      requestId,
    });

    // Stage 5 job alerts: notify workers in the area who opted in.
    if (approved && this.notifications !== null) {
      const workers = await this.prisma.workerProfile.findMany({
        where: { area: { contains: job.venueArea, mode: "insensitive" } },
        select: { userId: true },
        take: 100,
      });
      const notifications = this.notifications;
      for (let start = 0; start < workers.length; start += ALERT_BATCH_SIZE) {
        // allSettled: the job is already approved; a failed email is not fatal.
        await Promise.allSettled(
          workers.slice(start, start + ALERT_BATCH_SIZE).map((worker) =>
            notifications.sendNotification(worker.userId, "JOB_MATCH", {
              jobTitle: job.title,
              venueArea: job.venueArea,
              payRupeesPerHour: Number(job.payPaisePerHour) / 100,
            }),
          ),
        );
      }
    }
  }

  /** The public worker feed: APPROVED jobs with future open shifts. */
  async feed(query: JobFeedQuery): Promise<{
    items: Array<{
      jobId: number;
      title: string;
      venueArea: string;
      lat: number;
      lng: number;
      payRupeesPerHour: number;
      nextStart: string;
      openSlots: number;
    }>;
    nextCursor: number | null;
    hasNextPage: boolean;
  }> {
    const conditions: Prisma.Sql[] = [
      Prisma.sql`j.status = 'APPROVED'`,
      Prisma.sql`s.starts_at > now()`,
      Prisma.sql`s.slots_total > s.slots_filled`,
    ];
    if (query.cursor !== undefined) {
      conditions.push(Prisma.sql`j.id < ${query.cursor}`);
    }
    if (query.withinMeters !== undefined && query.lat !== undefined && query.lng !== undefined) {
      conditions.push(
        Prisma.sql`ST_DWithin(j.venue_point, ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}), 4326)::geography, ${query.withinMeters})`,
      );
    }
    if (query.from !== undefined) {
      conditions.push(Prisma.sql`s.starts_at >= ${query.from}::timestamptz`);
    }
    const where = Prisma.join(conditions, " AND ");

    const rows = await this.prisma.$queryRaw<FeedRow[]>(Prisma.sql`
      SELECT j.id, j.title, j.venue_area, j.venue_lat, j.venue_lng,
             j.pay_paise_per_hour,
             MIN(s.starts_at) AS next_start,
             SUM(s.slots_total - s.slots_filled) AS open_slots
      FROM jobs j
      JOIN shifts s ON s.job_id = j.id
      WHERE ${where}
      GROUP BY j.id
      ORDER BY j.id DESC
      LIMIT ${query.limit + 1}
    `);

    const hasNextPage = rows.length > query.limit;
    const page = hasNextPage ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);

    return {
      items: page.map((row) => ({
        jobId: row.id,
        title: row.title,
        venueArea: row.venue_area,
        lat: Number(row.venue_lat),
        lng: Number(row.venue_lng),
        payRupeesPerHour: Number(row.pay_paise_per_hour) / 100,
        nextStart: row.next_start.toISOString(),
        openSlots: Number(row.open_slots),
      })),
      nextCursor: hasNextPage && last !== undefined ? last.id : null,
      hasNextPage,
    };
  }

  /** Job detail for booking flows. Venue NAME is masked unless entitled. */
  async jobDetail(
    jobId: number,
    viewer: { businessUserId: number | null; isStaff: boolean; workerConfirmedOnJob: boolean },
  ): Promise<{
    jobId: number;
    title: string;
    description: string;
    venueName: string | null;
    venueArea: string;
    payRupeesPerHour: number;
    shifts: Array<{
      shiftId: number;
      startsAt: string;
      endsAt: string;
      openSlots: number;
      earningsRupees: number | null;
    }>;
  }> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { shifts: { orderBy: { startsAt: "asc" } } },
    });
    if (job === null || job.status !== "APPROVED") {
      throw problem(404, "JOB_NOT_FOUND", `no open job ${jobId}`);
    }

    const showVenueName =
      viewer.isStaff ||
      (viewer.workerConfirmedOnJob ?? false) ||
      (await this.ownsJob(jobId, viewer.businessUserId));

    return {
      jobId: job.id,
      title: job.title,
      description: job.description,
      venueName: showVenueName ? job.venueName : null,
      venueArea: job.venueArea,
      payRupeesPerHour: Number(job.payPaisePerHour) / 100,
      shifts: job.shifts.map((shift) => {
        const open = shift.slotsTotal - shift.slotsFilled;
        return {
          shiftId: shift.id,
          startsAt: shift.startsAt.toISOString(),
          endsAt: shift.endsAt.toISOString(),
          openSlots: open,
          earningsRupees:
            open > 0 ? Number(shiftEarningsPaise(job.payPaisePerHour, shift.startsAt, shift.endsAt)) / 100 : null,
        };
      }),
    };
  }

  /** The business's own jobs with shift summaries and pending-applicant counts. */
  async myJobs(
    businessUserId: number,
    page: { cursor?: number; limit: number } = { limit: 100 },
  ): Promise<{
    items: Array<{
      jobId: number;
      title: string;
      status: string;
      venueArea: string;
      payRupeesPerHour: number;
      pendingApplications: number;
      shifts: Array<{ shiftId: number; startsAt: string; openSlots: number }>;
    }>;
    nextCursor: number | null;
  }> {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw problem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }

    const rows = await this.prisma.job.findMany({
      where: {
        businessId: profile.id,
        ...(page.cursor !== undefined ? { id: { lt: page.cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take: page.limit + 1,
      include: {
        shifts: { orderBy: { startsAt: "asc" }, select: { id: true, startsAt: true, slotsTotal: true, slotsFilled: true } },
      },
    });

    const jobs = rows.slice(0, page.limit);
    const jobIds = jobs.map((job) => job.id);
    const pending = jobIds.length > 0
      ? await this.prisma.application.groupBy({
          by: ["shiftId"],
          where: { status: "PENDING", shift: { jobId: { in: jobIds } } },
          _count: { _all: true },
        })
      : [];
    const shiftJob = new Map(
      jobs.flatMap((job) => job.shifts.map((shift) => [shift.id, job.id] as const)),
    );
    const pendingByJob = new Map<number, number>();
    for (const row of pending) {
      const jobId = shiftJob.get(row.shiftId);
      if (jobId !== undefined) {
        pendingByJob.set(jobId, (pendingByJob.get(jobId) ?? 0) + row._count._all);
      }
    }

    return {
      nextCursor: rows.length > page.limit ? (jobs.at(-1)?.id ?? null) : null,
      items: jobs.map((job) => ({
        jobId: job.id,
        title: job.title,
        status: job.status,
        venueArea: job.venueArea,
        payRupeesPerHour: Number(job.payPaisePerHour) / 100,
        pendingApplications: pendingByJob.get(job.id) ?? 0,
        shifts: job.shifts.map((shift) => ({
          shiftId: shift.id,
          startsAt: shift.startsAt.toISOString(),
          openSlots: shift.slotsTotal - shift.slotsFilled,
        })),
      })),
    };
  }

  /** Pending applicants for one of the business's own jobs. */
  async jobApplications(
    businessUserId: number,
    jobId: number,
  ): Promise<{
    items: Array<{
      applicationId: number;
      shiftId: number;
      startsAt: string;
      workerName: string;
      workerPhone: string;
    }>;
  }> {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { businessId: true },
    });
    if (
      profile === null ||
      job === null ||
      job.businessId === null ||
      job.businessId !== profile.id
    ) {
      throw problem(403, "ROLE_MISMATCH", `job ${jobId} is not yours`);
    }

    const applications = await this.prisma.application.findMany({
      where: { shift: { jobId }, status: "PENDING" },
      orderBy: { id: "desc" },
      include: { shift: { select: { id: true, startsAt: true } } },
      take: 200,
    });
    const workers = await this.prisma.workerProfile.findMany({
      where: { userId: { in: applications.map((application) => application.workerUserId) } },
      select: { userId: true, fullName: true, phone: true },
    });
    const workerById = new Map(workers.map((worker) => [worker.userId, worker]));

    return {
      items: applications.map((application) => ({
        applicationId: application.id,
        shiftId: application.shiftId,
        startsAt: application.shift.startsAt.toISOString(),
        workerName: workerById.get(application.workerUserId)?.fullName ?? "unknown",
        workerPhone: workerById.get(application.workerUserId)?.phone ?? "",
      })),
    };
  }

  private async ownsJob(jobId: number, businessUserId: number | null): Promise<boolean> {
    if (businessUserId === null) {
      return false;
    }
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { businessId: true },
    });
    if (job === null || job.businessId === null) {
      return false;
    }
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    return profile?.id === job.businessId;
  }
}
