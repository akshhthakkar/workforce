import { randomUUID } from "node:crypto";
import process from "node:process";
import { HttpException } from "@nestjs/common";
import { prisma } from "@workforce/db";
import { afterAll, describe, expect, it } from "vitest";
import { AttendanceService } from "../src/modules/attendance/attendance.service";
import { BookingService } from "../src/modules/booking/booking.service";
import { LedgerAccounts, LedgerService } from "../src/modules/payments/ledger.service";
import { PaymentsService } from "../src/modules/payments/payments.service";
import { ConsentService } from "../src/modules/platform/consent.service";
import { ProfilesService } from "../src/modules/profiles/profiles.service";
import { AuditService } from "../src/modules/platform/audit.service";
import { RateLimitService } from "../src/modules/platform/rate-limit.service";
import { QueueService } from "../src/queue/queue.service";
import { TaskHandlerRegistry } from "../src/queue/task-handlers";
import type { Env } from "../src/config/env";

/** Regression tests for access control, money races and recurring tasks. */
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.warn("[api] DATABASE_URL not set: hardening tests are SKIPPED. This is not a pass.");
}

const REQUEST_ID = "req_hardening_tests";
const HOUR = 60 * 60 * 1000;

describe.skipIf(!databaseUrl)("hardening regressions (integration)", () => {
  const env: Env = {
    NODE_ENV: "test",
    PORT: 4000,
    LOG_LEVEL: "fatal",
    APP_VERSION: "0",
    DATABASE_URL: "postgresql://test/test",
  };
  const logger = { warn: () => undefined, info: () => undefined, error: () => undefined } as never;
  const registry = new TaskHandlerRegistry();
  const queue = new QueueService(prisma, logger, env, registry);
  const audit = new AuditService(prisma);
  const rateLimit = new RateLimitService(prisma);
  const ledger = new LedgerService(prisma);
  const booking = new BookingService(prisma, audit, rateLimit);
  const provider = {
    isConfigured: () => true,
    createFundOrder: async (input: { receipt: string }) => ({
      providerOrderId: `order_${input.receipt}_${randomUUID().slice(0, 8)}`,
      checkout: {},
    }),
    fetchPaymentStatus: async () => "PAID" as const,
    verifyWebhook: () => null,
  };
  const payments = new PaymentsService(prisma, env, provider, ledger, audit);
  const attendance = new AttendanceService(prisma, audit, queue, booking, rateLimit);
  attendance.setPayments(payments);

  const userIds: number[] = [];
  const jobIds: number[] = [];
  const taskRefs: string[] = [];

  afterAll(async () => {
    const bookings = await prisma.booking.findMany({
      where: { shift: { jobId: { in: jobIds } } },
      select: { id: true },
    });
    const bookingIds = bookings.map((row) => row.id);
    const records = await prisma.attendanceRecord.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { id: true },
    });
    await prisma.scheduledTask.deleteMany({
      where: { refId: { in: [...taskRefs, ...records.map((row) => String(row.id))] } },
    });
    await prisma.attendanceRecord.deleteMany({ where: { bookingId: { in: bookingIds } } });
    await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
    const profiles = await prisma.businessProfile.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    });
    const profileIds = profiles.map((row) => row.id);
    await prisma.invoice.deleteMany({ where: { businessProfileId: { in: profileIds } } });
    await prisma.paymentIntent.deleteMany({ where: { businessProfileId: { in: profileIds } } });
    await prisma.workerProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.businessProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { requestId: REQUEST_ID } });
    // Ledger entries are append-only by design and stay.
  });

  async function seedUser(role: "BUSINESS" | "WORKER") {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `h-${randomUUID().slice(0, 8)}@test.local`, role },
    });
    userIds.push(user.id);
    let profileId = 0;
    if (role === "BUSINESS") {
      const profile = await prisma.businessProfile.create({
        data: { userId: user.id, companyName: "Hardening Co", contactName: "T", phone: "9999999999" },
      });
      profileId = profile.id;
    }
    return { userId: user.id, profileId };
  }

  async function seedBooking(businessProfileId: number, workerUserId: number) {
    const startsAt = new Date(Date.now() + (100 + jobIds.length * 10) * HOUR);
    const endsAt = new Date(startsAt.getTime() + 4 * HOUR);
    const job = await prisma.job.create({
      data: {
        businessId: businessProfileId,
        title: "Hardening job",
        description: "Regression test job",
        venueName: "Venue",
        venueArea: "Test",
        venueLat: 23,
        venueLng: 72,
        payPaisePerHour: 12_000n,
        status: "APPROVED",
      },
    });
    jobIds.push(job.id);
    const shift = await prisma.shift.create({
      data: { jobId: job.id, startsAt, endsAt, slotsTotal: 2, slotsFilled: 1, checkInCode: "123456" },
    });
    const row = await prisma.booking.create({
      data: {
        shiftId: shift.id,
        workerUserId,
        status: "CONFIRMED",
        shiftStart: startsAt,
        shiftEnd: endsAt,
        amountPaise: 48_000n,
        idempotencyKey: `hardening-${randomUUID().slice(0, 12)}`,
      },
    });
    return { jobId: job.id, shiftId: shift.id, bookingId: row.id };
  }

  const status = (error: unknown) => (error instanceof HttpException ? error.getStatus() : null);

  it("blocks another business, then accrues pay and completes the booking", async () => {
    const owner = await seedUser("BUSINESS");
    const outsider = await seedUser("BUSINESS");
    const worker = await seedUser("WORKER");
    const seeded = await seedBooking(owner.profileId, worker.userId);

    const { attendanceId } = await attendance.checkIn(
      worker.userId,
      { shiftId: seeded.shiftId, code: "123456" },
      REQUEST_ID,
    );
    await attendance.checkOut(worker.userId, attendanceId, REQUEST_ID);

    await expect(attendance.approve(outsider.userId, attendanceId, REQUEST_ID)).rejects.toSatisfy(
      (error: unknown) => status(error) === 404,
    );
    await expect(
      attendance.correct(
        outsider.userId,
        attendanceId,
        { status: "NO_SHOW", correctionNote: "not my job" },
        REQUEST_ID,
      ),
    ).rejects.toSatisfy((error: unknown) => status(error) === 404);

    await attendance.approve(owner.userId, attendanceId, REQUEST_ID);
    const payable = await ledger.ensureAccount(LedgerAccounts.payableFor(worker.userId), "PAYABLE");
    expect(await ledger.accountBalancePaise(payable)).toBe(48_000n);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: seeded.bookingId } });
    expect(stored.status).toBe("COMPLETED");

    // Two payouts of the full balance at once: exactly one may win.
    const results = await Promise.allSettled(
      ["a", "b"].map((suffix) =>
        payments.recordPayout(
          owner.userId,
          { workerUserId: worker.userId, amountPaise: 48_000n, bookingId: seeded.bookingId },
          `hard-pay-${suffix}-${randomUUID().slice(0, 8)}`,
          REQUEST_ID,
        ),
      ),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await ledger.accountBalancePaise(payable)).toBe(0n);
  });

  it("answers 409, not 500, when a phone number belongs to another account", async () => {
    const profiles = new ProfilesService(prisma, audit, new ConsentService(prisma), rateLimit);
    const phone = `+919${String(Date.now()).slice(-8)}`;
    const identity = () => ({
      supabase: { id: randomUUID(), email: `h-${randomUUID().slice(0, 8)}@test.local`, authenticatorLevel: "aal1" },
      appUser: null,
    });
    const worker = await profiles.upsertWorker(
      identity(),
      { fullName: "Phone Owner", phone, area: "Test", languages: ["en"], adultConfirmed: true },
      REQUEST_ID,
    );
    userIds.push(worker.userId);
    await prisma.consentRecord.deleteMany({ where: { userId: worker.userId } });

    await expect(
      profiles.upsertBusiness(identity(), { companyName: "Co", contactName: "Me", phone }, REQUEST_ID),
    ).rejects.toSatisfy((error: unknown) => status(error) === 409);
  });

  it("frees one slot when the same booking is cancelled twice at once", async () => {
    const owner = await seedUser("BUSINESS");
    const worker = await seedUser("WORKER");
    const seeded = await seedBooking(owner.profileId, worker.userId);

    const results = await Promise.allSettled([
      booking.cancel(worker.userId, seeded.bookingId, REQUEST_ID),
      booking.cancel(worker.userId, seeded.bookingId, REQUEST_ID),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const shift = await prisma.shift.findUniqueOrThrow({ where: { id: seeded.shiftId } });
    expect(shift.slotsFilled).toBe(0);
  });

  it("funds only your own job and invoices once under concurrent webhooks", async () => {
    const owner = await seedUser("BUSINESS");
    const outsider = await seedUser("BUSINESS");
    const worker = await seedUser("WORKER");
    const seeded = await seedBooking(owner.profileId, worker.userId);
    const request = {
      jobId: seeded.jobId,
      amountPaise: 100_000n,
      idempotencyKey: `hard-fund-${randomUUID().slice(0, 8)}`,
    };

    await expect(payments.createFundIntent(outsider.userId, request, REQUEST_ID)).rejects.toSatisfy(
      (error: unknown) => status(error) === 404,
    );
    const { intentId } = await payments.createFundIntent(owner.userId, request, REQUEST_ID);
    const intent = await prisma.paymentIntent.findUniqueOrThrow({ where: { id: intentId } });
    const event = {
      providerRef: `pay_${randomUUID().slice(0, 12)}`,
      orderId: intent.providerRef,
      amountPaise: 100_000n,
    };
    await Promise.all([payments.settleFunding(event), payments.settleFunding(event)]);
    expect(await prisma.invoice.count({ where: { paymentIntentId: intentId } })).toBe(1);
  });

  it("keeps a self-rescheduling task pending and does not push back a waiting one", async () => {
    const refId = `hardening-${randomUUID().slice(0, 8)}`;
    const taskType = "test.recurring";
    taskRefs.push(refId);
    const later = new Date(Date.now() + 4 * HOUR);
    registry.register(taskType, async () => {
      await queue.enqueue({ taskType, refId, payload: {}, runAfter: later });
    });
    const { taskId } = await queue.enqueue({ taskType, refId, payload: {} });

    await queue["runTask"](taskId);
    let row = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: taskId } });
    expect(row.status).toBe("PENDING");
    expect(row.runAfter.getTime()).toBe(later.getTime());

    await queue.enqueue({ taskType, refId, payload: {}, runAfter: new Date(), onlyIfIdle: true });
    row = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: taskId } });
    expect(row.runAfter.getTime()).toBe(later.getTime());
  });
});
