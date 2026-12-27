import { BadRequestException, Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { CurrentIdentity, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import type { AttendanceService } from "./attendance.service";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({ message, error: "Bad Request", statusCode: 400 });
}

function requirePositiveInt(value: string, name: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw badRequest(`${name} must be a positive integer`);
  }
  return parsed;
}

const checkInSchema = z.object({
  shiftId: z.number().int().positive(),
  code: z.string().regex(/^[0-9]{6}$/, "code must be 6 digits"),
});

/** Worker surface: check in with the code, check out, see own history. */
@Roles("WORKER")
@Controller()
export class WorkerAttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post("attendance/check-in")
  async checkIn(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your worker profile first");
    }
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.attendance.checkIn(identity.appUser.id, parsed.data, requestId);
  }

  @Post("attendance/:id/check-out")
  async checkOut(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your worker profile first");
    }
    const attendanceId = requirePositiveInt(idParam, "id");
    await this.attendance.checkOut(identity.appUser.id, attendanceId, requestId);
    return { ok: true };
  }

  @Get("attendance/mine")
  async mine(
    @CurrentIdentity() identity: AuthIdentity,
    @Query() query: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your worker profile first");
    }
    const parsed = z
      .object({ limit: z.coerce.number().int().min(1).max(100).default(25) })
      .safeParse(query ?? {});
    return this.attendance.myAttendance(
      identity.appUser.id,
      parsed.success ? parsed.data.limit : 25,
    );
  }
}

/** Supervisor/ops surface: approvals and audited corrections. */
@Roles("OPERATIONS", "ADMIN", "BUSINESS")
@StaffOnly()
@Controller("ops/attendance")
export class OpsAttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Post(":id/approve")
  async approve(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const attendanceId = requirePositiveInt(idParam, "id");
    await this.attendance.approve(identity.appUser.id, attendanceId, requestId);
    return { ok: true };
  }

  @Post(":id/correct")
  async correct(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const attendanceId = requirePositiveInt(idParam, "id");
    const parsed = z
      .object({
        status: z.enum(["COMPLETED", "NO_SHOW", "DISPUTED"]),
        correctionNote: z.string().min(3).max(500),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    await this.attendance.correct(identity.appUser.id, attendanceId, parsed.data, requestId);
    return { ok: true };
  }
}
