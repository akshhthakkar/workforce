import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma, type PrismaClient } from "@prisma/client";
import { Queue, Worker, type Job } from "bullmq";
import Redis from "ioredis";
import type { Logger } from "../common/logger";
import { ENV, LOGGER } from "../common/tokens";
import type { Env } from "../config/env";
import { PRISMA_CLIENT } from "../prisma/prisma.module";
import {
  MAX_TASK_ATTEMPTS,
  PROCESSING_LEASE_SECONDS,
  QUEUE_NAME,
  SWEEPER_INTERVAL_MS,
  SWEEPER_JOB_NAME,
  SWEEPER_SCHEDULER_ID,
  TASK_JOB_NAME,
  UnknownTaskTypeError,
  redactUrlCredentials,
  retryBackoffMs,
  taskJobId,
} from "./queue-core";
import { TaskHandlerRegistry, type TaskPayload } from "./task-handlers";

/** Input for scheduling a task. Payload must be JSON-safe and id-typed, never documents. */
export interface EnqueueTaskInput {
  taskType: string;
  refId?: string | null;
  payload: Prisma.InputJsonValue;
  runAfter?: Date;
  /** Leave a task that is already waiting or running exactly as it is. */
  onlyIfIdle?: boolean;
}

export interface EnqueueResult {
  taskId: number;
}

/** Enqueue surface for modules. Inject QUEUE_PORT, never QueueService directly. */
export const QUEUE_PORT = Symbol("QUEUE_PORT");
export interface QueuePort {
  enqueue(input: EnqueueTaskInput): Promise<EnqueueResult>;
}

interface TaskJobData {
  taskId: number;
}

/** Type guard for the narrow data shape this queue writes. */
function isTaskJobData(value: unknown): value is TaskJobData {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  // Narrowing probe inside the guard: safe after the object check above.
  const probe = value as Record<string, unknown>;
  return typeof probe.taskId === "number";
}

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

/**
 * The task outbox (ADR 0005). PostgreSQL `scheduled_tasks` is the source of
 * truth; Redis/BullMQ is a transient trigger:
 *
 * - enqueue writes/refreshes the outbox row and adds a delayed BullMQ job.
 * - the sweeper (Job Scheduler + on boot) re-creates any missing job for due
 *   rows — so Render free-tier sleep and Redis loss lose nothing.
 * - processors CLAIM the row (PENDING, or a PROCESSING row with an expired
 *   lease) before executing, which makes every delivery idempotent.
 * - failures back off exponentially, stay PENDING, and go FAILED after
 *   MAX_TASK_ATTEMPTS. BullMQ performs no internal retries: the outbox owns
 *   retry state.
 *
 * Without REDIS_URL the service runs in outbox-only mode: rows are stored,
 * nothing triggers, and the first boot with a backend sweeps them up.
 */
@Injectable()
export class QueueService implements QueuePort, OnModuleInit, OnModuleDestroy {
  private connection: Redis | null = null;
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private lastBackendErrorLogAt = 0;

  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(LOGGER) private readonly logger: Logger,
    @Inject(ENV) private readonly env: Env,
    @Inject(TaskHandlerRegistry) private readonly handlers: TaskHandlerRegistry,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.env.REDIS_URL) {
      this.logger.warn(
        { mode: "outbox-only" },
        "REDIS_URL not set: scheduled tasks are stored but only trigger once a queue backend is configured",
      );
      return;
    }

    // Probe before wiring BullMQ: a wrong or unreachable REDIS_URL (observed
    // in production: an internal hostname that does not resolve) must degrade
    // to outbox-only mode, not turn the process into a retry-spamming zombie.
    const reachable = await this.probeBackend(this.env.REDIS_URL);
    if (!reachable) {
      this.logger.warn(
        { mode: "outbox-only", redisUrl: redactUrlCredentials(this.env.REDIS_URL) },
        "queue backend unreachable at boot: running in outbox-only mode — fix REDIS_URL and redeploy, or unset it",
      );
      return;
    }

    // maxRetriesPerRequest: null makes BullMQ wait for Redis to come back
    // instead of throwing (production guide). Temporary mid-flight outages
    // keep reconnecting; log lines are throttled to one per minute.
    this.connection = new Redis(this.env.REDIS_URL, { maxRetriesPerRequest: null });
    this.connection.on("error", (error: unknown) => this.logBackendError(error));

    this.queue = new Queue(QUEUE_NAME, {
      connection: this.connection,
      // Bounded removal keeps the 25 MB free Key Value from filling with
      // finished jobs (production guide: auto job removal).
      defaultJobOptions: {
        removeOnComplete: { age: 600, count: 500 },
        removeOnFail: { age: 24 * 60 * 60 },
      },
    });
    this.queue.on("error", (error: unknown) => this.logBackendError(error));

    this.worker = new Worker(
      QUEUE_NAME,
      (job: Job) => this.processJob(job.name, job.data),
      { connection: this.connection, concurrency: 5 },
    );
    this.worker.on("error", (error: unknown) => this.logBackendError(error));
    this.worker.on("failed", (job, error) => {
      // Row-level outcome is already on the outbox row; this is the queue-side reason.
      this.logger.error(
        { jobId: job?.id, jobName: job?.name, err: error },
        "queue job failed",
      );
    });

    await this.queue.upsertJobScheduler(
      SWEEPER_SCHEDULER_ID,
      { every: SWEEPER_INTERVAL_MS },
      { name: SWEEPER_JOB_NAME, data: {} },
    );

    // Sweep immediately on boot: re-create triggers for everything the outbox
    // says is due (covers anything lost while this process slept).
    const restored = await this.sweep();
    this.logger.info({ queue: QUEUE_NAME, restored }, "queue backend connected");
  }

  async onModuleDestroy(): Promise<void> {
    // Graceful shutdown (production guide): stop fetching, let in-flight jobs
    // finish, then release connections.
    await this.worker?.close();
    await this.queue?.close();
    this.connection?.quit();
  }

  /**
   * One short-lived connection attempt with no retries. A bad hostname
   * fails in milliseconds (ENOTFOUND); a black-holed address fails within
   * connectTimeout. Used only to decide outbox-only mode at boot.
   */
  private async probeBackend(url: string): Promise<boolean> {
    const probe = new Redis(url, {
      retryStrategy: () => null,
      connectTimeout: 8_000,
      lazyConnect: true,
    });
    // The rejection from connect() below is the reported failure path; this
    // listener only keeps ioredis from printing its own duplicate stderr line.
    probe.on("error", () => undefined);
    try {
      await probe.connect();
      return true;
    } catch {
      return false;
    } finally {
      probe.disconnect();
    }
  }

  /**
   * BullMQ and ioredis re-emit connection errors every few seconds while the
   * backend is down; one log line per minute carries the same information
   * without flooding the platform's log buffer.
   */
  private logBackendError(error: unknown): void {
    const now = Date.now();
    if (now - this.lastBackendErrorLogAt < 60_000) {
      return;
    }
    this.lastBackendErrorLogAt = now;
    this.logger.error({ err: error }, "queue backend connection error");
  }

  async enqueue(input: EnqueueTaskInput): Promise<EnqueueResult> {
    const runAfter = input.runAfter ?? new Date();
    const refId = input.refId ?? null;

    const existing = await this.prisma.scheduledTask.findFirst({
      where: { taskType: input.taskType, refId },
    });

    if (existing === null) {
      try {
        const task = await this.prisma.scheduledTask.create({
          data: {
            taskType: input.taskType,
            refId,
            payload: input.payload,
            runAfter,
            status: "PENDING",
            attempts: 0,
          },
        });
        await this.addTaskJob(task.id, task.attempts, runAfter);
        return { taskId: task.id };
      } catch (error) {
        // Two concurrent enqueues of the same logical task raced the unique
        // index: fall through and treat the winner's row as the task.
        if (!isPrismaUniqueViolation(error)) {
          throw error;
        }
      }
    }

    if (
      input.onlyIfIdle === true &&
      (existing?.status === "PENDING" || existing?.status === "PROCESSING")
    ) {
      return { taskId: existing.id };
    }

    // Idempotent re-enqueue: the row already tracks this logical task, so
    // refresh its schedule and reset transient state.
    const row =
      existing ??
      (await this.prisma.scheduledTask.findFirstOrThrow({
        where: { taskType: input.taskType, refId },
      }));
    const task = await this.prisma.scheduledTask.update({
      where: { id: row.id },
      data: {
        payload: input.payload,
        runAfter,
        status: "PENDING",
        attempts: 0,
        lastError: null,
      },
    });
    await this.addTaskJob(task.id, task.attempts, runAfter);
    return { taskId: task.id };
  }

  /**
   * Re-creates BullMQ jobs for due outbox rows that lost their trigger
   * (Redis wiped, job lost, process slept mid-run). Deterministic job ids
   * make repeated sweeps safe: BullMQ ignores duplicates that still exist.
   */
  async sweep(): Promise<number> {
    if (!this.queue) {
      return 0;
    }
    const rows = await this.prisma.$queryRaw<
      Array<{ id: number; attempts: number }>
    >`
      SELECT id, attempts FROM scheduled_tasks
      WHERE (status = 'PENDING' AND run_after <= now())
         OR (status = 'PROCESSING' AND updated_at < now() - make_interval(secs => ${PROCESSING_LEASE_SECONDS}))
      ORDER BY id
      LIMIT 500
    `;
    for (const row of rows) {
      await this.queue.add(TASK_JOB_NAME, { taskId: row.id } satisfies TaskJobData, {
        jobId: taskJobId(row.id, row.attempts),
        delay: 0,
      });
    }
    return rows.length;
  }

  /**
   * Runs due tasks in this process, for deployments with no queue backend
   * that call in from a scheduler. Claiming keeps it safe beside BullMQ.
   * Stops before the time budget so a serverless request can finish.
   */
  async runDue(limit = 50, budgetMs = 25_000): Promise<number> {
    const startedAt = Date.now();
    const rows = await this.prisma.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM scheduled_tasks
      WHERE (status = 'PENDING' AND run_after <= now())
         OR (status = 'PROCESSING' AND updated_at < now() - make_interval(secs => ${PROCESSING_LEASE_SECONDS}))
      ORDER BY run_after
      LIMIT ${limit}
    `;
    let ran = 0;
    for (const row of rows) {
      if (Date.now() - startedAt >= budgetMs) {
        break;
      }
      await this.runTask(row.id);
      ran += 1;
    }
    return ran;
  }

  private async addTaskJob(taskId: number, attempts: number, runAfter: Date): Promise<void> {
    if (!this.queue) {
      return; // outbox-only mode: the sweeper triggers it once a backend exists
    }
    const delayMs = Math.max(0, runAfter.getTime() - Date.now());
    await this.queue.add(TASK_JOB_NAME, { taskId } satisfies TaskJobData, {
      jobId: taskJobId(taskId, attempts),
      delay: delayMs,
    });
  }

  private async processJob(name: string, data: unknown): Promise<void> {
    if (name === SWEEPER_JOB_NAME) {
      await this.sweep();
      return;
    }
    if (name === TASK_JOB_NAME && isTaskJobData(data)) {
      await this.runTask(data.taskId);
      return;
    }
    throw new Error(`unknown queue job "${name}"`);
  }

  private async runTask(taskId: number): Promise<void> {
    const task = await this.prisma.scheduledTask.findUnique({ where: { id: taskId } });
    if (!task) {
      return; // the outbox row is gone; nothing to do
    }

    // Claim before executing: exactly one worker wins, even when the same
    // task is triggered twice (sweeper races, duplicate deliveries).
    const leaseExpiry = new Date(Date.now() - PROCESSING_LEASE_SECONDS * 1000);
    const claimed = await this.prisma.scheduledTask.updateMany({
      where: {
        id: taskId,
        OR: [
          { status: "PENDING" },
          { status: "PROCESSING", updatedAt: { lt: leaseExpiry } },
        ],
      },
      data: { status: "PROCESSING" },
    });
    if (claimed.count === 0) {
      return; // claimed by another worker, or already finished
    }

    const payload: TaskPayload = {
      taskId: task.id,
      taskType: task.taskType,
      refId: task.refId,
      payload: task.payload,
    };

    try {
      const handler = this.handlers.get(task.taskType);
      if (!handler) {
        throw new UnknownTaskTypeError(task.taskType);
      }
      await handler(payload);
      // Only close the row if it is still ours: a recurring handler has
      // already put it back to PENDING for its next run.
      await this.prisma.scheduledTask.updateMany({
        where: { id: taskId, status: "PROCESSING" },
        data: { status: "DONE", lastError: null },
      });
    } catch (error) {
      await this.recordFailure(taskId, task.attempts + 1, error);
    }
  }

  private async recordFailure(taskId: number, attempts: number, error: unknown): Promise<void> {
    const reason = error instanceof Error ? error.message : String(error);
    if (attempts >= MAX_TASK_ATTEMPTS) {
      await this.prisma.scheduledTask.update({
        where: { id: taskId },
        data: { status: "FAILED", attempts, lastError: reason },
      });
      this.logger.error({ taskId, attempts, err: error }, "scheduled task failed permanently");
      return;
    }
    // Stay PENDING with a backoff; the sweeper re-triggers after run_after.
    await this.prisma.scheduledTask.update({
      where: { id: taskId },
      data: {
        status: "PENDING",
        attempts,
        lastError: reason,
        runAfter: new Date(Date.now() + retryBackoffMs(attempts)),
      },
    });
    this.logger.warn({ taskId, attempts, reason }, "scheduled task failed, will retry");
  }
}
