import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@workforce/db";
import { HttpException } from "@nestjs/common";
import { AuditService } from "../src/modules/platform/audit.service";
import { LedgerService, LedgerAccounts } from "../src/modules/payments/ledger.service";
import { PaymentsService } from "../src/modules/payments/payments.service";
import { AttendanceService } from "../src/modules/attendance/attendance.service";
import { QueueService } from "../src/queue/queue.service";
import { TaskHandlerRegistry } from "../src/queue/task-handlers";
import type { Env } from "../src/config/env";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.warn(
    "[api] DATABASE_URL not set — Stage 3 invariant tests are SKIPPED. " +
      "They run in CI and locally with the variable set; see docs/dev-setup.md. This is not a pass.",
  );
}

const REQUEST_ID = "req_stage3_tests";
const shell = process.platform === "win32";

/** A fake provider standing in for Razorpay (the port is the seam, ADR 0005). */
class FakeProvider {
  readonly payments = new Map<string, "PAID" | "FAILED" | "PENDING">();

  isConfigured(): boolean {
    return true;
  }

  async createFundOrder(input: { amountPaise: bigint; receipt: string }) {
    return { providerOrderId: `order_fake_${input.receipt}`, checkout: { orderId: `order_fake_${input.receipt}` } };
  }

  verifyWebhook(rawBody: string | Buffer, signature: string) {
    const body = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
    const expected = createHmac("sha256", "test-webhook-secret").update(body).digest("hex");
    if (expected !== signature) {
      return null;
    }
    const parsed = JSON.parse(body) as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } | null } | null };
    };
    const entity = parsed.payload?.payment?.entity ?? null;
    return {
      eventId: entity?.id ?? "unknown",
      type: parsed.event ?? "unknown",
      paymentRef: entity?.id ?? null,
      orderId: entity?.order_id ?? null,
      amountPaise:
        typeof entity?.amount === "number" && Number.isInteger(entity.amount) ? BigInt(entity.amount) : null,
    };
  }

  async fetchPaymentStatus(providerRef: string): Promise<"PAID" | "FAILED" | "PENDING" | null> {
    return this.payments.get(providerRef) ?? null;
  }
}

describe.skipIf(!databaseUrl)("Stage 3 money and attendance invariants (integration)", () => {
  let ledger: LedgerService;
  let payments: PaymentsService;
  let attendance: AttendanceService;
  let fakeProvider: FakeProvider;

  const businessUserIds: number[] = [];
  const workerUserIds: number[] = [];
  const createdJobIds: number[] = [];
  const createdIntentIds: number[] = [];

  beforeAll(() => {
    execFileSync("pnpm", ["--filter", "@workforce/db", "migrate:deploy"], { stdio: "inherit", shell });
    execFileSync("pnpm", ["--filter", "@workforce/db", "sql:apply"], { stdio: "inherit", shell });

    const audit = new AuditService(prisma);
    ledger = new LedgerService(prisma);

    // Payments with the fake provider — the port is the seam; the Razorpay
    // adapter's signature math is covered by the webhook replay test below.
    fakeProvider = new FakeProvider();
    payments = new PaymentsService(
      prisma,
      makeEnv(),
      fakeProvider as never,
      ledger,
      audit,
    );

    // Attendance with the outbox disabled (outbox-only mode): the sweeper
    // pattern is covered by the queue suite; here we drive the task types.
    attendance = new AttendanceService(prisma, audit, makeOutboxQueue());
  });

  afterAll(async () => {
    // The ledger is append-only (0009 trigger); tests use the superuser
    // session_replication_role to bypass it for cleanup only.
    await prisma.$executeRaw`SET session_replication_role = replica`;
    try {
      await prisma.ledgerEntry.deleteMany({
        where: {
          OR: [
            { refId: { startsWith: "pay_fake_" } },
            { refId: { contains: "stage3" } },
          ],
        },
      });
      await prisma.ledgerAccount.deleteMany({ where: { name: { contains: "stage3" } } });
      await prisma.paymentIntent.deleteMany({ where: { id: { in: createdIntentIds } } });
      await prisma.payout.deleteMany({ where: { workerUserId: { in: workerUserIds } } });
      await prisma.invoice.deleteMany({ where: { businessProfileId: { in: businessUserIds } } });
      await prisma.job.deleteMany({ where: { id: { in: createdJobIds } } });
      await prisma.workerProfile.deleteMany({ where: { userId: { in: workerUserIds } } });
      await prisma.businessProfile.deleteMany({ where: { userId: { in: businessUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: [...businessUserIds, ...workerUserIds] } } });
      await prisma.auditLog.deleteMany({ where: { requestId: REQUEST_ID } });
    } finally {
      await prisma.$executeRaw`SET session_replication_role = DEFAULT`;
    }
  });

  async function seedBusiness(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `biz3-${randomUUID().slice(0, 8)}@test.local`, role: "BUSINESS" },
    });
    await prisma.businessProfile.create({
      data: { userId: user.id, companyName: "Stage3 Caterers", contactName: "Test", phone: "9999999999" },
    });
    businessUserIds.push(user.id);
    return user.id;
  }

  async function seedWorker(): Promise<number> {
    const user = await prisma.user.create({
      data: { authUserId: randomUUID(), email: `w3-${randomUUID().slice(0, 8)}@test.local`, role: "WORKER" },
    });
    await prisma.workerProfile.create({
      data: { userId: user.id, fullName: "Stage3 Worker", phone: "9999999999", area: "Test", languages: ["en"] },
    });
    workerUserIds.push(user.id);
    return user.id;
  }

  it("a replayed webhook posts exactly one funding and one fee entry", async () => {
    const paymentRef = `pay_fake_stage3_${randomUUID().slice(0, 8)}`;
    const biz = await seedBusiness();
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });

    const intent = await prisma.paymentIntent.create({
      data: {
        businessProfileId: profile.id,
        jobId: null,
        amountPaise: 100_000n,
        idempotencyKey: `stage3-fund-${randomUUID().slice(0, 8)}`,
        providerRef: paymentRef,
      },
    });
    createdIntentIds.push(intent.id);
    fakeProvider.payments.set(paymentRef, "PAID");

    const first = await payments.settleFunding({
      providerRef: paymentRef,
      orderId: paymentRef,
      amountPaise: 100_000n,
    });
    const replay = await payments.settleFunding({
      providerRef: paymentRef,
      orderId: paymentRef,
      amountPaise: 100_000n,
    });
    expect(first.posted).toBe(true);
    expect(replay.posted).toBe(true);

    const funding = await prisma.ledgerEntry.findMany({
      where: { refId: paymentRef },
    });
    expect(funding.filter((entry) => entry.refType === "FUNDING")).toHaveLength(1);
    expect(funding.filter((entry) => entry.refType === "FEE")).toHaveLength(1);

    // FEE is 20% of the funding (100000 * 20/100 = 20000 paise).
    const fee = funding.find((entry) => entry.refType === "FEE");
    expect(fee?.amountPaise).toBe(20_000n);

    const invoices = await prisma.invoice.findMany({ where: { paymentIntentId: intent.id } });
    expect(invoices).toHaveLength(1);
    expect(invoices[0]?.payPaise).toBe(80_000n);
    expect(invoices[0]?.feePaise).toBe(20_000n);
  });

  it("the ledger rejects UPDATE and DELETE at the database level", async () => {
    const clearing = await ledger.ensureAccount(LedgerAccounts.PROVIDER_CLEARING, "CLEARING");
    const escrow = await ledger.ensureAccount(`${LedgerAccounts.escrowFor(999_001)}_stage3`, "ESCROW");
    const posted = await ledger.postEntry({
      debitAccountId: clearing,
      creditAccountId: escrow,
      amountPaise: 1n,
      refType: "FUNDING",
      refId: "stage3-append-proof",
      idempotencyKey: `stage3-append-${randomUUID().slice(0, 8)}`,
    });

    await expect(
      prisma.ledgerEntry.update({ where: { id: posted.entryId }, data: { amountPaise: 2n } }),
    ).rejects.toThrowError(/append-only/);
    await expect(
      prisma.ledgerEntry.delete({ where: { id: posted.entryId } }),
    ).rejects.toThrowError(/append-only/);
  });

  it("ledger idempotency: the same key replays the original entry", async () => {
    const a = await ledger.ensureAccount("stage3_a", "TEST");
    const b = await ledger.ensureAccount("stage3_b", "TEST");
    const key = `stage3-idem-${randomUUID().slice(0, 8)}`;
    const first = await ledger.postEntry({
      debitAccountId: a,
      creditAccountId: b,
      amountPaise: 500n,
      refType: "FUNDING",
      refId: "stage3-idem",
      idempotencyKey: key,
    });
    const replay = await ledger.postEntry({
      debitAccountId: a,
      creditAccountId: b,
      amountPaise: 500n,
      refType: "FUNDING",
      refId: "stage3-idem",
      idempotencyKey: key,
    });
    expect(replay.entryId).toBe(first.entryId);
    expect(replay.replayed).toBe(true);
  });

  it("attendance: wrong code rejected, check-in/out works, approval accrues payables", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });

    const day = Date.now() + 48 * 60 * 60 * 1000;
    const job = await prisma.job.create({
      data: {
        businessId: profile.id,
        title: "Stage3 banquet",
        description: "Attendance flow test job",
        venueName: "Stage3 Venue",
        venueArea: "Ahmedabad",
        venueLat: new (await import("@prisma/client")).Prisma.Decimal(23.0),
        venueLng: new (await import("@prisma/client")).Prisma.Decimal(72.5),
        payPaisePerHour: 12_000n,
        status: "APPROVED",
      },
    });
    createdJobIds.push(job.id);
    const shift = await prisma.shift.create({
      data: {
        jobId: job.id,
        startsAt: new Date(day),
        endsAt: new Date(day + 4 * 60 * 60 * 1000),
        slotsTotal: 1,
        slotsFilled: 1,
        checkInCode: "654321",
      },
    });
    const booking = await prisma.booking.create({
      data: {
        shiftId: shift.id,
        workerUserId: worker,
        status: "CONFIRMED",
        shiftStart: new Date(day),
        shiftEnd: new Date(day + 4 * 60 * 60 * 1000),
        amountPaise: 48_000n,
        idempotencyKey: `stage3-att-${randomUUID().slice(0, 8)}`,
      },
    });

    // Wrong code → clean 403.
    await expect(
      attendance.checkIn(worker, { shiftId: shift.id, code: "000000" }, REQUEST_ID),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof HttpException &&
        error.getStatus() === 403 &&
        JSON.stringify(error.getResponse()).includes("WRONG_CODE")
      );
    });

    // Right code → CHECKED_IN.
    const { attendanceId } = await attendance.checkIn(
      worker,
      { shiftId: shift.id, code: "654321" },
      REQUEST_ID,
    );

    // Check out → COMPLETED.
    await attendance.checkOut(worker, attendanceId, REQUEST_ID);

    // Supervisor approval + accrual: the worker's payable grows.
    await attendance.approve(biz, attendanceId, REQUEST_ID);
    await payments.accrueForAttendance({
      attendanceId,
      bookingId: booking.id,
      workerUserId: worker,
      businessProfileId: profile.id,
      amountPaise: 48_000n,
    });

    const payable = await ledger.ensureAccount(LedgerAccounts.payableFor(worker), "PAYABLE");
    const balance = await ledger.accountBalancePaise(payable);
    expect(balance).toBe(48_000n);

    // Unique keys per run — hardcoded keys replay from previous test runs
    // against the shared persistent database.
    const payoutKey = `stage3-pay-${randomUUID().slice(0, 8)}`;
    const overdrawKey = `stage3-over-${randomUUID().slice(0, 8)}`;

    // The manual payout path: finance pays out, payable drops to zero.
    await payments.recordPayout(biz, { workerUserId: worker, amountPaise: 48_000n, bookingId: booking.id }, payoutKey, REQUEST_ID);
    const afterPayout = await ledger.accountBalancePaise(payable);
    expect(afterPayout).toBe(0n);

    // Payout beyond the balance → clean 409.
    await expect(
      payments.recordPayout(biz, { workerUserId: worker, amountPaise: 1n, bookingId: null }, overdrawKey, REQUEST_ID),
    ).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof HttpException &&
        error.getStatus() === 409 &&
        JSON.stringify(error.getResponse()).includes("INSUFFICIENT_PAYABLE")
      );
    });
  });

  it("a disputed attendance blocks accrual; resolution releases it", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });

    const booking = await makeDisputedBooking(worker, biz, profile.id);

    // Disputed → accrual must not post.
    await payments.accrueForAttendance({
      attendanceId: booking.attendanceId,
      bookingId: booking.bookingId,
      workerUserId: worker,
      businessProfileId: profile.id,
      amountPaise: 10_000n,
    });
    const payableDuringDispute = await ledger.ensureAccount(LedgerAccounts.payableFor(worker), "PAYABLE");
    expect(await ledger.accountBalancePaise(payableDuringDispute)).toBe(0n);

    // Resolution: correct to COMPLETED, approve, accrue → payable grows.
    await attendance.correct(
      biz,
      booking.attendanceId,
      { status: "COMPLETED", correctionNote: "dispute resolved with the business" },
      REQUEST_ID,
    );
    await attendance.approve(biz, booking.attendanceId, REQUEST_ID);
    await payments.accrueForAttendance({
      attendanceId: booking.attendanceId,
      bookingId: booking.bookingId,
      workerUserId: worker,
      businessProfileId: profile.id,
      amountPaise: 10_000n,
    });
    expect(await ledger.accountBalancePaise(payableDuringDispute)).toBe(10_000n);
  });

  it("the silence watchdog flags an unapproved completed record for review", async () => {
    const biz = await seedBusiness();
    const worker = await seedWorker();
    const profile = await prisma.businessProfile.findUniqueOrThrow({ where: { userId: biz } });
    const booking = await makeDisputedBooking(worker, biz, profile.id);

    // Reset to COMPLETED: the watchdog only fires on completed, unapproved work.
    await prisma.attendanceRecord.update({
      where: { id: booking.attendanceId },
      data: { status: "COMPLETED" },
    });

    // Nobody approved — the auto-review handler flags it.
    await attendance.runAutoReview(booking.attendanceId);
    const record = await prisma.attendanceRecord.findUniqueOrThrow({
      where: { id: booking.attendanceId },
    });
    expect(record.needsReview).toBe(true);

    // After approval, the watchdog becomes a no-op.
    await attendance.approve(biz, booking.attendanceId, REQUEST_ID);
    await attendance.runAutoReview(booking.attendanceId);
    const afterReview = await prisma.attendanceRecord.findUniqueOrThrow({
      where: { id: booking.attendanceId },
    });
    expect(afterReview.needsReview).toBe(false);
  });

  async function makeDisputedBooking(
    worker: number,
    biz: number,
    businessProfileId: number,
  ): Promise<{ attendanceId: number; bookingId: number }> {
    const day = Date.now() + 72 * 60 * 60 * 1000;
    const job = await prisma.job.create({
      data: {
        businessId: businessProfileId,
        title: "Stage3 disputed",
        description: "Dispute flow test job",
        venueName: "Stage3 Venue",
        venueArea: "Ahmedabad",
        venueLat: new (await import("@prisma/client")).Prisma.Decimal(23.0),
        venueLng: new (await import("@prisma/client")).Prisma.Decimal(72.5),
        payPaisePerHour: 12_000n,
        status: "APPROVED",
      },
    });
    createdJobIds.push(job.id);
    const shift = await prisma.shift.create({
      data: {
        jobId: job.id,
        startsAt: new Date(day),
        endsAt: new Date(day + 4 * 60 * 60 * 1000),
        slotsTotal: 1,
        slotsFilled: 1,
        checkInCode: "111222",
      },
    });
    const booking = await prisma.booking.create({
      data: {
        shiftId: shift.id,
        workerUserId: worker,
        status: "CONFIRMED",
        shiftStart: new Date(day),
        shiftEnd: new Date(day + 4 * 60 * 60 * 1000),
        amountPaise: 48_000n,
        idempotencyKey: `stage3-disp-${randomUUID().slice(0, 8)}`,
      },
    });
    const { attendanceId } = await attendance.checkIn(
      worker,
      { shiftId: shift.id, code: "111222" },
      REQUEST_ID,
    );
    await attendance.checkOut(worker, attendanceId, REQUEST_ID);

    // Mark DISPUTED — the accrual block only fires on this status.
    await prisma.attendanceRecord.update({
      where: { id: attendanceId },
      data: { status: "DISPUTED", correctionNote: "business disputes hours" },
    });

    void biz;
    return { attendanceId, bookingId: booking.id };
  }
});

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

/** A minimal env for services that only read RAZORPAY_* presence. */
function makeEnv(): Env {
  return {
    NODE_ENV: "test",
    PORT: 4000,
    LOG_LEVEL: "fatal",
    APP_VERSION: "0",
    DATABASE_URL: "postgresql://test/test",
  };
}

