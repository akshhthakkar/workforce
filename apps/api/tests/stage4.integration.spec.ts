import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@workforce/db";
import { Prisma } from "@prisma/client";
import { HttpException } from "@nestjs/common";
import { AuditService } from "../src/modules/platform/audit.service";
import { RateLimitService } from "../src/modules/platform/rate-limit.service";
import { JobsService } from "../src/modules/jobs/jobs.service";
import { BookingService } from "../src/modules/booking/booking.service";
import { AttendanceService } from "../src/modules/attendance/attendance.service";
import { AUTO_REVIEW_TASK_TYPE } from "../src/modules/attendance/attendance-core";
import { StaffingService } from "../src/modules/staffing/staffing.service";
import type { StaffingRequestInput } from "../src/modules/staffing/staffing.dto";
import { SupportService } from "../src/modules/support/support.service";
import { QueueService } from "../src/queue/queue.service";
import { TaskHandlerRegistry } from "../src/queue/task-handlers";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.warn(
    "[api] DATABASE_URL not set — Stage 4 staffing and support tests are SKIPPED. " +
      "They run in CI and locally with the variable set; see docs/dev-setup.md. This is not a pass.",
  );
}

const REQUEST_ID = "req_stage4_tests";
const shell = process.platform === "win32";
const CHECK_IN_CODE = "424242";

describe.skipIf(!databaseUrl)("Stage 4 staffing and support (integration)", () => {
  let staffing: StaffingService;
  let support: SupportService;
  let attendance: AttendanceService;

  const businessUserIds: number[] = [];
  const workerUserIds: number[] = [];
  const opsUserIds: number[] = [];
  const createdJobIds: number[] = [];
  const createdOrderIds: number[] = [];
  const createdAttendanceIds: number[] = [];

  beforeAll(() => {
    execFileSync("pnpm", ["--filter", "@workforce/db", "migrate:deploy"], { stdio: "inherit", shell });
    execFileSync("pnpm", ["--filter", "@workforce/db", "sql:apply"], { stdio: "inherit", shell });

    const audit = new AuditService(prisma);
    const rateLimit = new RateLimitService(prisma);
    const jobs = new JobsService(prisma, audit, rateLimit);
    const booking = new BookingService(prisma, audit, rateLimit);
    const queue = makeOutboxQueue();

    staffing = new StaffingService(prisma, audit, jobs, booking, queue);
    support = new SupportService(prisma, audit);
    // Attendance with the outbox queue in outbox-only mode: check-ins store
    // their watchdog rows and nothing triggers; the suite deletes its rows.
    attendance = new AttendanceService(prisma, audit, queue);
  });

  afterAll(async () => {
    // Check-ins leave outbox rows; delete exactly the ones this suite made.
    await prisma.scheduledTask.deleteMany({
      where: { taskType: AUTO_REVIEW_TASK_TYPE, refId: { in: createdAttendanceIds.map(String) } },
    });
    // Staffing orders reference business profiles with ON DELETE RESTRICT, so
    // they must go first. Jobs cascade to shifts, which cascade to bookings;
    // attendance records, disputes and ratings cascade from bookings.
    // Profiles before users, users last.
    await prisma.staffingOrder.deleteMany({ where: { id: { in: createdOrderIds } } });
    await prisma.job.deleteMany({ where: { id: { in: createdJobIds } } });
    await prisma.workerProfile.deleteMany({ where: { userId: { in: workerUserIds } } });
    await prisma.businessProfile.deleteMany({ where: { userId: { in: businessUserIds } } });
    await prisma.user.deleteMany({
      where: { id: { in: [...businessUserIds, ...workerUserIds, ...opsUserIds] } },
    });
    await prisma.auditLog.deleteMany({ where: { requestId: REQUEST_ID } });
  });

  async function seedBusiness(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `biz4-${randomUUID().slice(0, 8)}@test.local`, role: "BUSINESS" },
    });
    await prisma.businessProfile.create({
      data: { userId: user.id, companyName: "Stage4 Caterers", contactName: "Test", phone: "9999999999" },
    });
    businessUserIds.push(user.id);
    return user.id;
  }

  async function seedWorker(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `w4-${randomUUID().slice(0, 8)}@test.local`, role: "WORKER" },
    });
    await prisma.workerProfile.create({
      data: { userId: user.id, fullName: "Stage4 Worker", phone: "9999999999", area: "Test", languages: ["en"] },
    });
    workerUserIds.push(user.id);
    return user.id;
  }

  async function seedOps(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `ops4-${randomUUID().slice(0, 8)}@test.local`, role: "OPERATIONS" },
    });
    opsUserIds.push(user.id);
    return user.id;
  }

  /**
   * A confirmed booking on a fresh one-slot shift (the stage3 seeding shape):
   * the support flows under test only need the booking row to exist.
   */
  async function seedConfirmedBooking(
    worker: number,
    businessProfileId: number,
    startsInHours: number,
  ): Promise<{ shiftId: number; bookingId: number }> {
    const start = Date.now() + startsInHours * 60 * 60 * 1000;
    const end = start + 4 * 60 * 60 * 1000;
    const job = await prisma.job.create({
      data: {
        businessId: businessProfileId,
        title: "Stage4 banquet",
        description: "Support flow test job",
        venueName: "Stage4 Venue",
        venueArea: "Ahmedabad",
        venueLat: new Prisma.Decimal(23.0),
        venueLng: new Prisma.Decimal(72.5),
        payPaisePerHour: 12_000n,
        status: "APPROVED",
      },
    });
    createdJobIds.push(job.id);
    const shift = await prisma.shift.create({
      data: {
        jobId: job.id,
        startsAt: new Date(start),
        endsAt: new Date(end),
        slotsTotal: 1,
        slotsFilled: 1,
        checkInCode: CHECK_IN_CODE,
      },
    });
    const booking = await prisma.booking.create({
      data: {
        shiftId: shift.id,
        workerUserId: worker,
        status: "CONFIRMED",
        shiftStart: new Date(start),
        shiftEnd: new Date(end),
        amountPaise: 48_000n,
        idempotencyKey: `stage4-book-${randomUUID().slice(0, 8)}`,
      },
    });
    return { shiftId: shift.id, bookingId: booking.id };
  }

  /** A booking whose attendance went check-in → check-out (COMPLETED). */
  async function seedCompletedShift(
    biz: number,
    worker: number,
    startsInHours: number,
  ): Promise<{ bookingId: number; attendanceId: number }> {
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });
    const { shiftId, bookingId } = await seedConfirmedBooking(worker, profile.id, startsInHours);
    const { attendanceId } = await attendance.checkIn(worker, { shiftId, code: CHECK_IN_CODE }, REQUEST_ID);
    await attendance.checkOut(worker, attendanceId, REQUEST_ID);
    createdAttendanceIds.push(attendanceId);
    return { bookingId, attendanceId };
  }

  it("staffing order lifecycle: request → quote → approve generates the job and shifts", async () => {
    const biz = await seedBusiness();
    const ops = await seedOps();

    const { orderId } = await staffing.request(
      biz,
      {
        title: "Stage4 wedding servers",
        description: "Servers across two evening shifts a day for a two-day wedding.",
        venueName: "Stage4 Grand Hall",
        venueArea: "Maninagar, Ahmedabad",
        venueLat: 23.0225,
        venueLng: 72.5714,
        payRupeesPerHour: 150,
        slotsTotal: 3,
        shiftsPerDay: 2,
        days: 2,
      },
      REQUEST_ID,
    );
    createdOrderIds.push(orderId);

    const requested = await prisma.staffingOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(requested.status).toBe("REQUESTED");
    // Money is stored as BigInt paise, never rupees (invariant #1).
    expect(requested.payPaisePerHour).toBe(15_000n);

    await staffing.quote(ops, orderId, 480_000n, REQUEST_ID);
    const quoted = await prisma.staffingOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(quoted.status).toBe("QUOTED");
    expect(quoted.quotedPaise).toBe(480_000n);

    const approved = await staffing.approve(biz, orderId, REQUEST_ID);
    const jobId = approved.jobId;
    if (jobId === null) {
      throw new Error("staffing approve did not generate a job");
    }
    createdJobIds.push(jobId);

    const order = await prisma.staffingOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe("APPROVED");
    expect(order.jobId).toBe(jobId);
    expect(order.approvedById).toBe(biz);
    expect(order.approvedAt).not.toBeNull();

    const job = await prisma.job.findUniqueOrThrow({ where: { id: jobId } });
    expect(job.title).toBe("Stage4 wedding servers");
    const shifts = await prisma.shift.findMany({ where: { jobId } });
    // days (2) × shiftsPerDay (2), each carrying the requested slot count.
    expect(shifts).toHaveLength(4);
    expect(shifts.every((shift) => shift.slotsTotal === 3)).toBe(true);
    // The generated shifts are in the future, ready for booking.
    expect(shifts.every((shift) => shift.startsAt.getTime() > Date.now())).toBe(true);
  });

  it("quoting an already-quoted staffing order fails with a clean 404", async () => {
    const biz = await seedBusiness();
    const ops = await seedOps();
    const { orderId } = await staffing.request(biz, makeOrderInput(), REQUEST_ID);
    createdOrderIds.push(orderId);

    await staffing.quote(ops, orderId, 120_000n, REQUEST_ID);

    await expect(staffing.quote(ops, orderId, 120_000n, REQUEST_ID)).rejects.toSatisfy((error: unknown) =>
      isProblem(error, 404, "NOT_QUOTED"),
    );
  });

  it("a business can reject a quoted staffing order", async () => {
    const biz = await seedBusiness();
    const ops = await seedOps();
    const { orderId } = await staffing.request(biz, makeOrderInput(), REQUEST_ID);
    createdOrderIds.push(orderId);
    await staffing.quote(ops, orderId, 90_000n, REQUEST_ID);

    await staffing.reject(biz, orderId, REQUEST_ID);

    const order = await prisma.staffingOrder.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe("REJECTED");
    expect(order.jobId).toBeNull();
    // A rejected order is terminal: approval afterwards is a clean 409.
    await expect(staffing.approve(biz, orderId, REQUEST_ID)).rejects.toSatisfy((error: unknown) =>
      isProblem(error, 409, "ALREADY_DECIDED"),
    );
  });

  it("dispute lifecycle: open on a booking, ops resolves it, the status changes", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const ops = await seedOps();
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });
    const { bookingId } = await seedConfirmedBooking(worker, profile.id, 48);

    const { disputeId } = await support.openDispute(
      biz,
      { bookingId, reason: "worker left before the shift ended" },
      REQUEST_ID,
    );
    const open = await prisma.dispute.findUniqueOrThrow({ where: { id: disputeId } });
    expect(open.status).toBe("OPEN");
    expect(open.raisedById).toBe(biz);

    await support.resolveDispute(
      ops,
      disputeId,
      { resolution: "venue confirmed a split: half the shift is paid", status: "RESOLVED_SPLIT" },
      REQUEST_ID,
    );

    const resolved = await prisma.dispute.findUniqueOrThrow({ where: { id: disputeId } });
    expect(resolved.status).toBe("RESOLVED_SPLIT");
    expect(resolved.resolution).toBe("venue confirmed a split: half the shift is paid");
    expect(resolved.resolvedById).toBe(ops);
    expect(resolved.resolvedAt).not.toBeNull();
  });

  it("rating: a completed shift rates once; the 48-hour window is enforced", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const first = await seedCompletedShift(biz, worker, 24);

    const { ratingId } = await support.rate(
      biz,
      { bookingId: first.bookingId, stars: 5, comment: "on time, great service" },
      REQUEST_ID,
    );
    const rating = await prisma.rating.findUniqueOrThrow({ where: { id: ratingId } });
    expect(rating.stars).toBe(5);
    expect(rating.workerUserId).toBe(worker);

    // One rating per booking: the service surfaces the duplicate as a clean
    // 409 (audit #20), backed by the unique constraint on booking_id.
    await expect(support.rate(biz, { bookingId: first.bookingId, stars: 4 }, REQUEST_ID)).rejects.toSatisfy(
      (error: unknown) => isProblem(error, 409, "ALREADY_RATED"),
    );

    // The window: a checkout older than 48 hours closes rating for good.
    const second = await seedCompletedShift(biz, worker, 30);
    await prisma.attendanceRecord.update({
      where: { id: second.attendanceId },
      data: { checkedOutAt: new Date(Date.now() - 72 * 60 * 60 * 1000) },
    });
    await expect(support.rate(biz, { bookingId: second.bookingId, stars: 3 }, REQUEST_ID)).rejects.toSatisfy(
      (error: unknown) => isProblem(error, 403, "WINDOW_CLOSED"),
    );
  });

  it("a worker appeals their rating and the reason is recorded", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const otherWorker = await seedWorker();
    const { bookingId } = await seedCompletedShift(biz, worker, 36);

    const { ratingId } = await support.rate(biz, { bookingId, stars: 2, comment: "arrived late" }, REQUEST_ID);

    // Only the rated worker can appeal — anyone else gets a clean 404.
    await expect(support.appeal(otherWorker, ratingId, "not my rating", REQUEST_ID)).rejects.toSatisfy(
      (error: unknown) => isProblem(error, 404, "NOT_YOURS"),
    );

    await support.appeal(worker, ratingId, "the business changed the reporting time without notice", REQUEST_ID);
    const appealed = await prisma.rating.findUniqueOrThrow({ where: { id: ratingId } });
    expect(appealed.appealReason).toBe("the business changed the reporting time without notice");
    expect(appealed.appealedAt).not.toBeNull();
  });
});

/** A minimal valid staffing request for the guard-rail tests. */
function makeOrderInput(): StaffingRequestInput {
  return {
    title: "Stage4 event crew",
    description: "Event crew for one evening through managed staffing.",
    venueName: "Stage4 Hall",
    venueArea: "Maninagar, Ahmedabad",
    venueLat: 23.0225,
    venueLng: 72.5714,
    payRupeesPerHour: 120,
    slotsTotal: 2,
    shiftsPerDay: 1,
    days: 1,
  };
}

/** True when the error is one of our { code, message } HttpExceptions. */
function isProblem(error: unknown, status: number, code: string): boolean {
  return (
    error instanceof HttpException &&
    error.getStatus() === status &&
    JSON.stringify(error.getResponse()).includes(code)
  );
}

/** Outbox-only queue: tasks are stored; the test drives handlers directly. */
function makeOutboxQueue(): QueueService {
  const registry = new TaskHandlerRegistry();
  const logger = {
    warn: () => undefined,
    info: () => undefined,
    error: () => undefined,
  } as never;
  const env = {
    NODE_ENV: "test",
    PORT: 4000,
    LOG_LEVEL: "fatal",
    APP_VERSION: "0",
    DATABASE_URL: "postgresql://test/test",
    REDIS_URL: undefined,
  } as never;
  // The real prisma client: the outbox writes rows, the test reads them.
  return new QueueService(prisma, logger, env, registry);
}
