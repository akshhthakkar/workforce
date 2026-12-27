import { execFileSync } from "node:child_process";
import process from "node:process";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@workforce/db";
import { HttpException } from "@nestjs/common";
import { AuditService } from "../src/modules/platform/audit.service";
import { RateLimitService } from "../src/modules/platform/rate-limit.service";
import { JobsService } from "../src/modules/jobs/jobs.service";
import { BookingService } from "../src/modules/booking/booking.service";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.warn(
    "[api] DATABASE_URL not set — Stage 2 invariant tests are SKIPPED. " +
      "They run in CI and locally with the variable set; see docs/dev-setup.md. This is not a pass.",
  );
}

const REQUEST_ID = "req_stage2_tests";
const shell = process.platform === "win32";

/** The invariant suite from the plan: last slot, overlap, idempotency, applications. */
describe.skipIf(!databaseUrl)("Stage 2 booking invariants (integration)", () => {
  let jobs: JobsService;
  let booking: BookingService;

  const businessUserId: number[] = [];
  const workerUserIds: number[] = [];
  const createdJobIds: number[] = [];

  beforeAll(() => {
    execFileSync("pnpm", ["--filter", "@workforce/db", "migrate:deploy"], { stdio: "inherit", shell });
    execFileSync("pnpm", ["--filter", "@workforce/db", "sql:apply"], { stdio: "inherit", shell });

    const audit = new AuditService(prisma);
    const rateLimit = new RateLimitService(prisma);
    jobs = new JobsService(prisma, audit, rateLimit);
    booking = new BookingService(prisma, audit, rateLimit);
  });

  afterAll(async () => {
    // Bookings/applications/shifts cascade from jobs; users last.
    await prisma.job.deleteMany({ where: { id: { in: createdJobIds } } });
    await prisma.workerProfile.deleteMany({ where: { userId: { in: workerUserIds } } });
    await prisma.businessProfile.deleteMany({ where: { userId: { in: businessUserId } } });
    await prisma.user.deleteMany({ where: { id: { in: [...businessUserId, ...workerUserIds] } } });
    await prisma.auditLog.deleteMany({ where: { requestId: REQUEST_ID } });
  });

  async function seedBusiness(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `biz-${randomUUID().slice(0, 8)}@test.local`, role: "BUSINESS" },
    });
    await prisma.businessProfile.create({
      data: { userId: user.id, companyName: "Stage2 Caterers", contactName: "Test", phone: "9999999999" },
    });
    businessUserId.push(user.id);
    return user.id;
  }

  async function seedWorker(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `w-${randomUUID().slice(0, 8)}@test.local`, role: "WORKER" },
    });
    await prisma.workerProfile.create({
      data: { userId: user.id, fullName: "Stage2 Worker", phone: "9999999999", area: "Test", languages: ["en"] },
    });
    workerUserIds.push(user.id);

    // Stage 5 eligibility gate: workers need ≥3 completed shifts to instant-book.
    // Seed dummy completed bookings so the test workers are eligible.
    for (let i = 0; i < 3; i += 1) {
      const pastJob = await prisma.job.create({
        data: {
          businessId: null,
          title: `Eligibility job ${i}`,
          description: "Dummy completed shift for instant-booking eligibility.",
          venueName: "Test Venue",
          venueArea: "Test",
          venueLat: new (await import("@prisma/client")).Prisma.Decimal(23.0),
          venueLng: new (await import("@prisma/client")).Prisma.Decimal(72.5),
          payPaisePerHour: 12_000n,
          status: "APPROVED",
        },
      });
      createdJobIds.push(pastJob.id);
      const pastShift = await prisma.shift.create({
        data: {
          jobId: pastJob.id,
          startsAt: new Date(Date.now() - (10 + i) * 24 * 60 * 60 * 1000),
          endsAt: new Date(Date.now() - (10 + i) * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000),
          slotsTotal: 1,
          slotsFilled: 1,
        },
      });
      await prisma.booking.create({
        data: {
          shiftId: pastShift.id,
          workerUserId: user.id,
          status: "COMPLETED",
          shiftStart: pastShift.startsAt,
          shiftEnd: pastShift.endsAt,
          amountPaise: 48_000n,
          idempotencyKey: `eligibility-${user.id}-${i}`,
        },
      });
    }

    return user.id;
  }

  async function seedApprovedJob(
    businessId: number,
    shifts: Array<{ startsAt: Date; endsAt: Date; slotsTotal: number }>,
  ): Promise<number> {
    const { jobId } = await jobs.createJob(
      businessId,
      {
        title: "Banquet servers needed",
        description: "Serving guests at a wedding banquet in Ahmedabad.",
        venueName: "Stage2 Venue",
        venueArea: "Maninagar, Ahmedabad",
        venueLat: 23.0225,
        venueLng: 72.5714,
        payRupeesPerHour: 120,
        shifts: shifts.map((shift) => ({
          startsAt: shift.startsAt.toISOString(),
          endsAt: shift.endsAt.toISOString(),
          slotsTotal: shift.slotsTotal,
        })),
      },
      REQUEST_ID,
    );
    createdJobIds.push(jobId);
    await prisma.job.update({ where: { id: jobId }, data: { status: "APPROVED" } });
    return jobId;
  }

  it("last slot: exactly one of two concurrent instant bookings wins", async () => {
    const biz = await seedBusiness();
    const workerA = await seedWorker();
    const workerB = await seedWorker();

    const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
    const jobId = await seedApprovedJob(biz, [
      { startsAt: new Date(tomorrow), endsAt: new Date(tomorrow + 4 * 60 * 60 * 1000), slotsTotal: 1 },
    ]);
    const shift = await prisma.shift.findFirstOrThrow({ where: { jobId } });

    const results = await Promise.allSettled([
      booking.instantBook(workerA, { shiftId: shift.id, idempotencyKey: "race-a-0001" }, REQUEST_ID),
      booking.instantBook(workerB, { shiftId: shift.id, idempotencyKey: "race-b-0002" }, REQUEST_ID),
    ]);

    const wins = results.filter((result) => result.status === "fulfilled");
    const losses = results.filter((result) => result.status === "rejected");
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);

    const lossReason = losses[0];
    if (lossReason === undefined || lossReason.status !== "rejected") {
      throw new Error("unreachable: satisfies type narrowing");
    }
    expect(lossReason.reason).toBeInstanceOf(HttpException);
    const response = (lossReason.reason as HttpException).getResponse();
    expect(JSON.stringify(response)).toContain("SHIFT_FULL");

    const after = await prisma.shift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(after.slotsFilled).toBe(1);
  });

  it("overlapping shift: the database exclusion constraint wins, as a clean 409", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();

    const day = Date.now() + 48 * 60 * 60 * 1000;
    const jobId = await seedApprovedJob(biz, [
      { startsAt: new Date(day + 10 * 60 * 60 * 1000), endsAt: new Date(day + 14 * 60 * 60 * 1000), slotsTotal: 5 },
      { startsAt: new Date(day + 12 * 60 * 60 * 1000), endsAt: new Date(day + 16 * 60 * 60 * 1000), slotsTotal: 5 },
    ]);
    const shifts = await prisma.shift.findMany({
      where: { jobId },
      orderBy: { startsAt: "asc" },
    });
    const shiftA = shifts[0];
    const shiftB = shifts[1];
    if (shiftA === undefined || shiftB === undefined) {
      throw new Error("seed did not create the two overlapping shifts");
    }

    const first = await booking.instantBook(worker, { shiftId: shiftA.id, idempotencyKey: "ovl-1-0001" }, REQUEST_ID);
    expect(first.status).toBe("CONFIRMED");

    let caught: unknown;
    try {
      await booking.instantBook(worker, { shiftId: shiftB.id, idempotencyKey: "ovl-2-0002" }, REQUEST_ID);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(409);
    expect(JSON.stringify((caught as HttpException).getResponse())).toContain("OVERLAP");

    // And at the raw database level, with the application bypassed entirely.
    await expect(
      prisma.booking.create({
        data: {
          shiftId: shiftB.id,
          workerUserId: worker,
          status: "CONFIRMED",
          shiftStart: shiftB.startsAt,
          shiftEnd: shiftB.endsAt,
          idempotencyKey: "ovl-raw-0003",
        },
      }),
    ).rejects.toThrowError(/bookings_no_overlapping_confirmed_shifts/);
  });

  it("idempotency: replaying the same key returns the original booking", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const day = Date.now() + 72 * 60 * 60 * 1000;
    const jobId = await seedApprovedJob(biz, [
      { startsAt: new Date(day), endsAt: new Date(day + 3 * 60 * 60 * 1000), slotsTotal: 2 },
    ]);
    const shift = await prisma.shift.findFirstOrThrow({ where: { jobId } });

    const first = await booking.instantBook(worker, { shiftId: shift.id, idempotencyKey: "idem-aa-0001" }, REQUEST_ID);
    const replay = await booking.instantBook(worker, { shiftId: shift.id, idempotencyKey: "idem-aa-0001" }, REQUEST_ID);
    expect(replay.bookingId).toBe(first.bookingId);

    // A replay consumed no extra slot.
    const after = await prisma.shift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(after.slotsFilled).toBe(1);
  });

  it("applications: approve books through the locked path, reject stays a no", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const day = Date.now() + 96 * 60 * 60 * 1000;
    const jobId = await seedApprovedJob(biz, [
      { startsAt: new Date(day), endsAt: new Date(day + 5 * 60 * 60 * 1000), slotsTotal: 1 },
    ]);
    const shift = await prisma.shift.findFirstOrThrow({ where: { jobId } });

    const { applicationId } = await booking.apply(worker, shift.id, REQUEST_ID);
    const approved = await booking.decideApplication(biz, applicationId, true, REQUEST_ID);
    expect(approved.bookingId).not.toBeNull();

    const roster = await prisma.booking.findFirstOrThrow({
      where: { shiftId: shift.id, workerUserId: worker },
    });
    expect(roster.status).toBe("CONFIRMED");

    const { applicationId: applicationId2 } = await booking.apply(
      await seedWorker(),
      shift.id,
      REQUEST_ID,
    );
    const rejected = await booking.decideApplication(biz, applicationId2, false, REQUEST_ID);
    expect(rejected.bookingId).toBeNull();

    const application = await prisma.application.findUniqueOrThrow({ where: { id: applicationId2 } });
    expect(application.status).toBe("REJECTED");
  });

  it("feed: approved jobs with future open shifts appear, pay in whole rupees", async () => {
    const biz = await seedBusiness();
    const day = Date.now() + 120 * 60 * 60 * 1000;
    const jobId = await seedApprovedJob(biz, [
      { startsAt: new Date(day), endsAt: new Date(day + 4 * 60 * 60 * 1000), slotsTotal: 3 },
    ]);

    const feed = await jobs.feed({ limit: 25 });
    const item = feed.items.find((entry) => entry.jobId === jobId);
    expect(item).toBeDefined();
    expect(item?.venueArea).toContain("Ahmedabad");
    expect(item?.payRupeesPerHour).toBe(120);
    expect(item?.openSlots).toBe(3);
    // Venue name is masked in the feed (detail masks it too until confirmed).
    expect(JSON.stringify(feed.items.find((entry) => entry.jobId === jobId))).not.toContain("Stage2 Venue");
  });
});
