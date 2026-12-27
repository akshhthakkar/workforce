import { Inject, Module, type OnModuleInit } from "@nestjs/common";
import type { Logger } from "../../common/logger";
import { ENV, LOGGER } from "../../common/tokens";
import type { Env } from "../../config/env";
import { PaymentsModule } from "../payments/payments.module";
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
  imports: [PaymentsModule],
  providers: [PayoutsAutomationService],
  exports: [PayoutsAutomationService],
})
export class PayoutsAutomationModule implements OnModuleInit {
  constructor(
    @Inject(TaskHandlerRegistry) private readonly handlers: TaskHandlerRegistry,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
    private readonly payouts: PayoutsAutomationService,
    @Inject(ENV) private readonly env: Env,
    @Inject(LOGGER) private readonly logger: Logger,
  ) {}

  onModuleInit(): void {
    const autoPayouts = this.env.AUTO_PAYOUTS_ENABLED === "true";

    // The payout sweep: each run enqueues the next. When disabled, a task left
    // over from an earlier boot completes without paying or rescheduling.
    this.handlers.register(AUTO_PAYOUT_TASK_TYPE, async (_task) => {
      if (!autoPayouts) {
        return;
      }
      await this.payouts.runPayoutSweep();
      await this.queue.enqueue({
        taskType: AUTO_PAYOUT_TASK_TYPE,
        refId: "recurring",
        payload: {},
        runAfter: new Date(Date.now() + AUTO_PAYOUT_INTERVAL_MS),
      });
    });

    // The reconciliation sweep: same pattern, daily.
    this.handlers.register(RECONCILIATION_TASK_TYPE, async (_task) => {
      await this.payouts.runReconciliation();
      await this.queue.enqueue({
        taskType: RECONCILIATION_TASK_TYPE,
        refId: "recurring",
        payload: {},
        runAfter: new Date(Date.now() + RECONCILIATION_INTERVAL_MS),
      });
    });

    // First runs. onlyIfIdle keeps a reboot from pushing a waiting run back.
    if (autoPayouts) {
      this.kickOff(AUTO_PAYOUT_TASK_TYPE, 60_000);
    }
    this.kickOff(RECONCILIATION_TASK_TYPE, RECONCILIATION_INTERVAL_MS);
  }

  private kickOff(taskType: string, delayMs: number): void {
    this.queue
      .enqueue({
        taskType,
        refId: "recurring",
        payload: {},
        runAfter: new Date(Date.now() + delayMs),
        onlyIfIdle: true,
      })
      .catch((error: unknown) => {
        this.logger.error({ err: error, taskType }, "could not schedule recurring task");
      });
  }
}
