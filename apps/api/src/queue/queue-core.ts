/**
 * Pure constants and helpers for the task outbox. Unit-tested in isolation;
 * keep this file free of I/O and framework imports.
 */

/** The single BullMQ queue; job names dispatch inside it. */
export const QUEUE_NAME = "workforce-tasks";

/** Job name for running one scheduled task. */
export const TASK_JOB_NAME = "task";

/** Job name for the periodic sweeper that re-creates lost Redis jobs. */
export const SWEEPER_JOB_NAME = "sweeper";

/** BullMQ Job Scheduler id for the sweeper. */
export const SWEEPER_SCHEDULER_ID = "scheduled-task-sweeper";

/** How often the sweeper runs. */
export const SWEEPER_INTERVAL_MS = 60_000;

/**
 * A task stuck in PROCESSING longer than this is considered dead (worker
 * slept or crashed mid-job) and gets re-enqueued by the sweeper.
 */
export const PROCESSING_LEASE_SECONDS = 600;

/** A task that keeps failing transitions to FAILED after this many attempts. */
export const MAX_TASK_ATTEMPTS = 5;

/**
 * Stable BullMQ job id for a task attempt. Including the attempt number
 * keeps retries addable even while a failed predecessor still lingers in
 * Redis; the sweeper can always reconstruct it from the row's state.
 */
export function taskJobId(taskId: number, attempts: number): string {
  return `scheduled-task-${taskId}-attempt-${attempts}`;
}

/** Exponential backoff for failed task retries: 1 min doubling, capped at 30 min. */
export function retryBackoffMs(attempts: number): number {
  const capped = Math.min(Math.max(attempts, 1), 6);
  return Math.min(2 ** capped * 30_000, 30 * 60_000);
}

/** Strips credentials from a Redis URL before it goes near a log line. */
export function redactUrlCredentials(url: string): string {
  return url.replace(/:\/\/[^@/\s]+@/, "://***@");
}

/** Raised when a task row names a type no module registered a handler for. */
export class UnknownTaskTypeError extends Error {
  constructor(taskType: string) {
    super(`no task handler registered for "${taskType}"`);
    this.name = "UnknownTaskTypeError";
  }
}
