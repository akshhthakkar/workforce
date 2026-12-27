import type { Prisma } from "@prisma/client";

/** What every task handler receives. Payloads carry ids, never secrets (AGENTS.md invariant 6). */
export interface TaskPayload {
  taskId: number;
  taskType: string;
  refId: string | null;
  payload: Prisma.JsonValue;
}

export type TaskHandler = (task: TaskPayload) => Promise<void>;

/**
 * Registry of task-type handlers. Modules register their handlers at boot
 * (Stage 1+); tasks naming an unregistered type fail with
 * UnknownTaskTypeError and are recorded on the outbox row.
 */
export class TaskHandlerRegistry {
  private readonly handlers = new Map<string, TaskHandler>();

  register(taskType: string, handler: TaskHandler): void {
    if (this.handlers.has(taskType)) {
      throw new Error(`task handler already registered for "${taskType}"`);
    }
    this.handlers.set(taskType, handler);
  }

  get(taskType: string): TaskHandler | undefined {
    return this.handlers.get(taskType);
  }
}
