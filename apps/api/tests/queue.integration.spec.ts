import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@workforce/db";
import { createLogger } from "../src/common/logger";
import type { Env } from "../src/config/env";
import {
  MAX_TASK_ATTEMPTS,
  UnknownTaskTypeError,
  taskJobId,
} from "../src/queue/queue-core";
import { TaskHandlerRegistry, type TaskPayload } from "../src/queue/task-handlers";
import { QueueService } from "../src/queue/queue.service";

const databaseUrl = process.env.DATABASE_URL;
const redisUrl = process.env.REDIS_URL;
const canRunIntegration = databaseUrl !== undefined && redisUrl !== undefined;

if (!canRunIntegration) {
  console.warn(
    "[api] DATABASE_URL and/or REDIS_URL not set — queue integration tests are SKIPPED. " +
      "They run in CI (Redis + Postgres services) and locally with both variables set; " +
      "see docs/dev-setup.md. This is not a pass.",
  );
}

const DB_PACKAGE_DIR = path.resolve(process.cwd(), "../../packages/db");
const testEnv: Env = {
  NODE_ENV: "test",
  PORT: 4000,
  LOG_LEVEL: "fatal",
  APP_VERSION: "0.1.0-test",
  DATABASE_URL: databaseUrl ?? "postgresql://unreachable/test",
  REDIS_URL: redisUrl,
};

describe.skipIf(!canRunIntegration)("queue outbox (integration)", () => {
  let service: QueueService;
  const processed: TaskPayload[] = [];

  beforeAll(() => {
    // Self-contained: bring the database to the current migration state.
    execFileSync("node", ["scripts/with-env.mjs", "prisma", "migrate", "deploy"], {
      stdio: "inherit",
      cwd: DB_PACKAGE_DIR,
    });
    execFileSync("node", ["scripts/apply-sql-migrations.mjs"], {
      stdio: "inherit",
      cwd: DB_PACKAGE_DIR,
    });

    const registry = new TaskHandlerRegistry();
    registry.register("test.echo", async (task) => {
      processed.push(task);
    });

    service = new QueueService(prisma, createLogger("fatal"), testEnv, registry);
    return service.onModuleInit();
  });

  afterAll(async () => {
    await service.onModuleDestroy();
    await prisma.scheduledTask.deleteMany({ where: { taskType: { startsWith: "test." } } });
  });

  it("processes an enqueued task exactly once", async () => {
    const { taskId } = await service.enqueue({
      taskType: "test.echo",
      refId: "it-once",
      payload: { note: "hello" },
    });

    await vi.waitFor(() => {
      expect(processed.filter((task) => task.refId === "it-once")).toHaveLength(1);
    });

    const row = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: taskId } });
    expect(row.status).toBe("DONE");
    expect(row.lastError).toBeNull();
  });

  it("re-creates a lost Redis trigger from the outbox without double-processing", async () => {
    // A due PENDING row with no BullMQ job: exactly what a Redis wipe leaves behind.
    const row = await prisma.scheduledTask.create({
      data: {
        taskType: "test.echo",
        refId: "it-sweeper",
        payload: { note: "swept" },
        runAfter: new Date(Date.now() - 60_000),
        status: "PENDING",
        attempts: 0,
      },
    });

    expect(taskJobId(row.id, 0)).toBe(`scheduled-task-${row.id}-attempt-0`);

    const restored = await service.sweep();
    expect(restored).toBeGreaterThan(0);

    await vi.waitFor(() => {
      expect(processed.filter((task) => task.refId === "it-sweeper")).toHaveLength(1);
    });

    // A second sweep while the row is DONE must not re-deliver.
    await service.sweep();
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(processed.filter((task) => task.refId === "it-sweeper")).toHaveLength(1);

    const after = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.status).toBe("DONE");
  });

  it("fails unknown task types with a clear error after the final attempt", async () => {
    // attempts sits one below the cap, so a single failure settles the row.
    const row = await prisma.scheduledTask.create({
      data: {
        taskType: "test.unknown",
        refId: "it-unknown",
        payload: {},
        runAfter: new Date(Date.now() - 60_000),
        status: "PENDING",
        attempts: MAX_TASK_ATTEMPTS - 1,
      },
    });

    await service.sweep();

    await vi.waitFor(async () => {
      const settled = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: row.id } });
      expect(settled.status).toBe("FAILED");
    });

    const settled = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: row.id } });
    expect(settled.attempts).toBe(MAX_TASK_ATTEMPTS);
    expect(settled.lastError).toBe(new UnknownTaskTypeError("test.unknown").message);
  });
});

describe.skipIf(!databaseUrl)("queue outbox degrade (integration)", () => {
  it(
    "falls back to outbox-only mode when the backend is unreachable",
    { timeout: 30_000 },
    async () => {
      const unreachableEnv: Env = { ...testEnv, REDIS_URL: "redis://127.0.0.1:1/0" };
      const service = new QueueService(
        prisma,
        createLogger("fatal"),
        unreachableEnv,
        new TaskHandlerRegistry(),
      );

      // Must not throw: an unreachable backend degrades, it never crashes boot.
      await service.onModuleInit();

      // Outbox semantics hold: the task is stored, waiting for a backend.
      const { taskId } = await service.enqueue({
        taskType: "test.degrade",
        refId: "it-degrade",
        payload: {},
      });
      const stored = await prisma.scheduledTask.findUniqueOrThrow({ where: { id: taskId } });
      expect(stored.status).toBe("PENDING");

      await service.onModuleDestroy();
      await prisma.scheduledTask.deleteMany({ where: { taskType: { startsWith: "test." } } });
    },
  );
});
