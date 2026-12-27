import { Inject, Module, type OnModuleInit } from "@nestjs/common";
import { WorkerAttendanceController, OpsAttendanceController } from "./attendance.controller";
import { AUTO_REVIEW_TASK_TYPE } from "./attendance-core";
import { AttendanceService } from "./attendance.service";
import { TaskHandlerRegistry } from "../../queue/task-handlers";

/**
 * Attendance module. The silence watchdog registers its queue handler at
 * boot so the outbox task always finds a processor (AGENTS.md invariant #8).
 */
@Module({
  controllers: [WorkerAttendanceController, OpsAttendanceController],
  providers: [AttendanceService],
})
export class AttendanceModule implements OnModuleInit {
  constructor(
    @Inject(TaskHandlerRegistry) private readonly handlers: TaskHandlerRegistry,
    private readonly attendance: AttendanceService,
  ) {}

  onModuleInit(): void {
    this.handlers.register(AUTO_REVIEW_TASK_TYPE, async (task) => {
      const payload = task.payload as { attendanceId?: unknown };
      if (typeof payload.attendanceId === "number") {
        await this.attendance.runAutoReview(payload.attendanceId);
      }
    });
  }
}
