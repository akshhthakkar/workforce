import { Controller, Get, Headers, Inject, NotFoundException } from "@nestjs/common";
import { timingSafeEqual } from "node:crypto";
import { ENV } from "../common/tokens";
import type { Env } from "../config/env";
import { Public } from "../modules/identity/auth.decorators";
import { QueueService } from "./queue.service";

/** Constant-time check of the scheduler's bearer secret. */
export function isSchedulerCall(header: string | undefined, secret: string | undefined): boolean {
  if (secret === undefined || header === undefined) {
    return false;
  }
  const expected = Buffer.from(`Bearer ${secret}`, "utf8");
  const received = Buffer.from(header, "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

@Public()
@Controller("internal/tasks")
export class TasksController {
  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** 404 for anyone without the secret, so the route is not advertised. */
  @Get("run")
  async run(@Headers("authorization") authorization: string | undefined) {
    if (!isSchedulerCall(authorization, this.env.CRON_SECRET)) {
      throw new NotFoundException();
    }
    return { ran: await this.queue.runDue() };
  }
}
