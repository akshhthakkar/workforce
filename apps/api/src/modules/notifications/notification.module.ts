import { Global, Inject, Module, type OnModuleInit } from "@nestjs/common";
import { TaskHandlerRegistry } from "../../queue/task-handlers";
import { WorkerNotificationsController } from "./notification.controller";
import { SHIFT_REMINDER_TASK_TYPE } from "./notification-core";
import { EMAIL_ADAPTER, LogEmailAdapter } from "./email-adapter";
import { NotificationService } from "./notification.service";

/**
 * Notifications module (Stage 4). Global so any module can inject
 * NotificationService (booking schedules shift reminders) without importing
 * this module directly. The shift reminder registers its queue handler at
 * boot so the outbox task always finds a processor (AGENTS.md invariant #8).
 */
@Global()
@Module({
  controllers: [WorkerNotificationsController],
  providers: [NotificationService, { provide: EMAIL_ADAPTER, useClass: LogEmailAdapter }],
  exports: [NotificationService, EMAIL_ADAPTER],
})
export class NotificationModule implements OnModuleInit {
  constructor(
    @Inject(TaskHandlerRegistry) private readonly handlers: TaskHandlerRegistry,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit(): void {
    this.handlers.register(SHIFT_REMINDER_TASK_TYPE, async (task) => {
      const payload = task.payload as { bookingId?: unknown };
      if (typeof payload.bookingId === "number") {
        await this.notifications.runShiftReminder(payload.bookingId);
      }
    });
  }
}
