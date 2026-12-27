import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { StaffOnly } from "../identity/auth.decorators";
import { Roles } from "../identity/auth.decorators";
import { CurrentIdentity, RequestId } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { pilotQuerySchema } from "./pilot.dto";
import type { PilotLogService } from "./pilot-log.service";

@Controller("ops/pilot-log")
@Roles("OPERATIONS", "ADMIN")
@StaffOnly()
export class PilotLogController {
  constructor(private readonly pilotLog: PilotLogService) {}

  @Post()
  async create(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ): Promise<{ id: number }> {
    const opsUserId = requireOpsUser(identity);
    return this.pilotLog.create(opsUserId, body, requestId);
  }

  @Get()
  async list(
    @Query() query: unknown,
  ): Promise<{ items: unknown[]; nextCursor: number | null; hasNextPage: boolean }> {
    const parsed = pilotQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues.map((issue) => issue.message),
        error: "Bad Request",
        statusCode: 400,
      });
    }
    return this.pilotLog.list(parsed.data);
  }

  @Patch(":id")
  async update(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ): Promise<void> {
    const opsUserId = requireOpsUser(identity);
    const id = Number.parseInt(idParam, 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException({
        message: "id must be a positive integer",
        error: "Bad Request",
        statusCode: 400,
      });
    }
    await this.pilotLog.update(opsUserId, id, body, requestId);
  }

  @Get("export.csv")
  async exportCsv(@Res() response: Response): Promise<void> {
    const csv = await this.pilotLog.exportCsv();
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", 'attachment; filename="pilot-log.csv"');
    response.send(csv);
  }
}

function requireOpsUser(identity: AuthIdentity): number {
  if (identity.appUser === null) {
    throw new BadRequestException({
      message: "operations actions require a completed staff profile",
      error: "Bad Request",
      statusCode: 400,
    });
  }
  return identity.appUser.id;
}
