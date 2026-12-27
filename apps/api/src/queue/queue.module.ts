import { Global, Module } from "@nestjs/common";
import { QueueService, QUEUE_PORT } from "./queue.service";
import { TaskHandlerRegistry } from "./task-handlers";

/**
 * The task outbox. Global so any module can inject QUEUE_PORT to enqueue
 * and TaskHandlerRegistry to register its handlers; no module needs to
 * import this module directly.
 */
@Global()
@Module({
  providers: [
    TaskHandlerRegistry,
    QueueService,
    { provide: QUEUE_PORT, useExisting: QueueService },
  ],
  exports: [TaskHandlerRegistry, QueueService, QUEUE_PORT],
})
export class QueueModule {}
