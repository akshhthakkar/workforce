import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { Public } from "../identity/auth.decorators";
import { ENV } from "../../common/tokens";
import type { Env } from "../../config/env";
import { HealthService } from "./health.service";

export const APP_NAME = "workforce-api";

@Controller("health")
@Public()
export class HealthController {
  constructor(
    @Inject(HealthService) private readonly health: HealthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Liveness: the process is up. No dependencies are checked. */
  @Get()
  getLiveness(): { status: "ok"; service: string; version: string } {
    return { status: "ok", service: APP_NAME, version: this.env.APP_VERSION };
  }

  /** Readiness: the process can serve traffic; requires a reachable database. */
  @Get("ready")
  async getReadiness(): Promise<{ status: "ready"; service: string; version: string }> {
    if (!(await this.health.checkDatabase())) {
      throw new ServiceUnavailableException("database is not responding");
    }
    return { status: "ready", service: APP_NAME, version: this.env.APP_VERSION };
  }
}
