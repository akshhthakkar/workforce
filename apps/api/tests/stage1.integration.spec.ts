import { execFileSync } from "node:child_process";
import process from "node:process";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@workforce/db";
import { AuditService } from "../src/modules/platform/audit.service";
import { ConsentService } from "../src/modules/platform/consent.service";
import { RateLimitService } from "../src/modules/platform/rate-limit.service";
import { PilotLogService } from "../src/modules/pilot/pilot-log.service";
import { ProfilesService } from "../src/modules/profiles/profiles.service";
import type { AuthIdentity } from "../src/modules/identity/auth.types";

const databaseUrl = process.env.DATABASE_URL;

/** Phone numbers are unique per user: vary them per run so leftovers never collide. */
const RUN_DIGITS = String(Date.now()).slice(-7);
const testPhone = (n: number): string => `+919${RUN_DIGITS}${n}`;

if (!databaseUrl) {
  console.warn(
    "[api] DATABASE_URL not set — Stage 1 flow integration tests are SKIPPED. " +
      "They run in CI and locally with the variable set; see docs/dev-setup.md. This is not a pass.",
  );
}

/** Every test user gets a fresh Supabase-shaped identity. */
function makeIdentity(): AuthIdentity {
  return {
    supabase: { id: randomUUID(), email: `stage1-${randomUUID().slice(0, 8)}@test.local`, authenticatorLevel: "aal2" },
    appUser: null,
  };
}

describe.skipIf(!databaseUrl)("Stage 1 flows (integration)", () => {
  let profiles: ProfilesService;
  let pilotLog: PilotLogService;
  const createdUserIds: number[] = [];
  const createdPilotEntryIds: number[] = [];

  beforeAll(() => {
    // Self-contained: bring the database to the current migration state.
    // pnpm --filter is cwd-independent (the prisma bin lives in packages/db).
    // shell: pnpm is a .cmd shim on Windows.
    const shell = process.platform === "win32";
    execFileSync("pnpm", ["--filter", "@workforce/db", "migrate:deploy"], {
      stdio: "inherit",
      shell,
    });
    execFileSync("pnpm", ["--filter", "@workforce/db", "sql:apply"], {
      stdio: "inherit",
      shell,
    });

    const audit = new AuditService(prisma);
    profiles = new ProfilesService(prisma, audit, new ConsentService(prisma), new RateLimitService(prisma));
    pilotLog = new PilotLogService(prisma, audit);
  });

  afterAll(async () => {
    await prisma.pilotLogEntry.deleteMany({ where: { id: { in: createdPilotEntryIds } } });
    await prisma.consentRecord.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.verificationRecord.deleteMany({ where: { subjectUserId: { in: createdUserIds } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
    await prisma.workerProfile.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("signs a worker up with the minimal intake, records consent and audits", async () => {
    const identity = makeIdentity();
    const { userId } = await profiles.upsertWorker(
      identity,
      {
        fullName: "Ravi Patel",
        phone: testPhone(1),
        area: "Maninagar, Ahmedabad",
        languages: ["gu", "hi"],
        adultConfirmed: true,
      },
      "req_stage1_worker",
    );
    createdUserIds.push(userId);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.role).toBe("WORKER");
    expect(user.authUserId).toBe(identity.supabase.id);

    const profile = await prisma.workerProfile.findUniqueOrThrow({ where: { userId } });
    expect(profile.fullName).toBe("Ravi Patel");

    const consents = await prisma.consentRecord.findMany({ where: { userId } });
    expect(consents.map((row) => row.consentType).sort()).toEqual([
      "ADULT_ATTESTATION",
      "SIGNUP_NOTICE",
    ]);

    const audits = await prisma.auditLog.findMany({
      where: { entityType: "worker_profile", requestId: "req_stage1_worker", actorUserId: userId },
    });
    expect(audits).toHaveLength(1);
    expect(audits[0]?.action).toBe("worker_profile.upsert");
  });

  it("refuses a role change when the same auth user signs up as a business", async () => {
    const identity = makeIdentity();
    const { userId } = await profiles.upsertWorker(
      identity,
      {
        fullName: "Ravi Patel",
        phone: testPhone(2),
        area: "Paldi, Ahmedabad",
        languages: ["en"],
        adultConfirmed: true,
      },
      "req_stage1_worker2",
    );
    createdUserIds.push(userId);

    await expect(
      profiles.upsertBusiness(
        identity,
        { companyName: "Shree Caterers", contactName: "Mehta", phone: testPhone(2) },
        "req_stage1_conflict",
      ),
    ).rejects.toThrowError(/already registered with a different role/);
  });

  it("lets ops record, correct and export pilot entries with audit history", async () => {
    const { userId } = await profiles.upsertWorker(
      makeIdentity(),
      {
        fullName: "Ravi Patel",
        phone: testPhone(3),
        area: "Navrangpura, Ahmedabad",
        languages: ["gu"],
        adultConfirmed: true,
      },
      "req_stage1_ops_user",
    );
    createdUserIds.push(userId);

    const created = await pilotLog.create(
      userId,
      {
        entryType: "PAYMENT",
        workerName: "Ravi Patel",
        workerPhone: testPhone(3),
        occurredOn: "2026-12-27",
        payload: { method: "UPI", paidOn: "2026-12-27" },
        amountPaise: 45000,
      },
      "req_stage1_pilot",
    );
    createdPilotEntryIds.push(created.id);

    await pilotLog.update(
      userId,
      created.id,
      { amountPaise: 50000, note: "corrected after overtime" },
      "req_stage1_pilot",
    );

    const row = await prisma.pilotLogEntry.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.amountPaise).toBe(50000n);

    const audits = await prisma.auditLog.findMany({
      where: { entityType: "pilot_log", entityId: String(created.id) },
      orderBy: { id: "asc" },
    });
    expect(audits.map((rowAudit) => rowAudit.action)).toEqual(["pilot_log.create", "pilot_log.update"]);
    expect(JSON.stringify(audits[0])).toContain('"45000"');
    expect(JSON.stringify(audits[1])).toContain('"50000"');

    const csv = await pilotLog.exportCsv();
    expect(csv).toContain("Ravi Patel");
    expect(csv).toContain("50000");

    const page = await pilotLog.list({ limit: 25 });
    expect(page.items.some((item) => (item as { id: number }).id === created.id)).toBe(true);
  });

  it("rate limits by bucket and window", async () => {
    const rateLimit = new RateLimitService(prisma);
    const bucket = `test:ratelimit:${randomUUID()}`;
    const results: boolean[] = [];
    for (let i = 0; i < 4; i += 1) {
      results.push(await rateLimit.consume(bucket, 3, 3600));
    }
    expect(results).toEqual([true, true, true, false]);
    await prisma.rateLimitBucket.deleteMany({ where: { bucketKey: bucket } });
  });
});
