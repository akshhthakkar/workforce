import { Inject, Module, type OnModuleInit } from "@nestjs/common";
import { PayoutsAutomationService } from "./payouts-automation.service";
import {
  AUTO_PAYOUT_TASK_TYPE,
  AUTO_PAYOUT_INTERVAL_MS,
  RECONCILIATION_TASK_TYPE,
  RECONCILIATION_INTERVAL_MS,
} from "./payouts-automation-core";
import { TaskHandlerRegistry } from "../../queue/task-handlers";
import { QUEUE_PORT, type QueuePort } from "../../queue/queue.service";

/**
 * Stage 5 automation module (plan v2): registers the payout sweep and
 * reconciliation handlers at boot. The tasks are self-perpetuating —
 * each run enqueues the next through the outbox, and the queue sweeper
 * re-creates them if the chain breaks (Render sleep, Redis wipe).
 */
@Module({
  providers: [PayoutsAutomationService],
  exports: [PayoutsAutomationService],
})
export class PayoutsAutomationModule implements OnModuleInit {
  constructor(
    @Inject(TaskHandlerRegistry) private readonly handlers: TaskHandlerRegistry,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
    private readonly payouts: PayoutsAutomationService,
  ) {}

  onModuleInit(): void {
    // The payout sweep: each run enqueues the next (self-perpetuating).
    this.handlers.register(AUTO_PAYOUT_TASK_TYPE, async (_task) => {
      const result = await this.payouts.runPayoutSweep();
      // Enqueue the next sweep.
      await this.queue.enqueue({
        taskType: AUTO_PAYOUT_TASK_TYPE,
        refId: "recurring",
        payload: {},
        runAfter: new Date(Date.now() + AUTO_PAYOUT_INTERVAL_MS),
      });
      void result;
    });

    // The reconciliation sweep: same pattern, daily.
    this.handlers.register(RECONCILIATION_TASK_TYPE, async (_task) => {
      const result = await this.payouts.runReconciliation();
      await this.queue.enqueue({
        taskType: RECONCILIATION_TASK_TYPE,
        refId: "recurring",
        payload: {},
        runAfter: new Date(Date.now() + RECONCILIATION_INTERVAL_MS),
      });
      void result;
    });

    // Kick off the first runs (the outbox's (taskType, refId) unique key
    // makes this idempotent across reboots).
    void this.queue.enqueue({
      taskType: AUTO_PAYOUT_TASK_TYPE,
      refId: "recurring",
      payload: {},
      runAfter: new Date(Date.now() + 60_000),
    });
    void this.queue.enqueue({
      taskType: RECONCILIATION_TASK_TYPE,
      refId: "recurring",
      payload: {},
      runAfter: new Date(Date.now() + RECONCILIATION_INTERVAL_MS),
    });
  }
}
