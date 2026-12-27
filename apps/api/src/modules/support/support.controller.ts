import { BadRequestException, Body, Controller, Get, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { CurrentIdentity, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import type { SupportService } from "./support.service";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({ message, error: "Bad Request", statusCode: 400 });
}

/** Worker surface: open disputes, report incidents, appeal ratings. */
@Roles("WORKER", "BUSINESS")
@Controller()
export class WorkerSupportController {
  constructor(private readonly support: SupportService) {}

  @Post("disputes")
  async openDispute(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your profile first");
    }
    const parsed = z
      .object({ bookingId: z.number().int().positive(), reason: z.string().min(3).max(1000) })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.support.openDispute(identity.appUser.id, parsed.data, requestId);
  }

  @Post("incidents")
  async reportIncident(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your profile first");
    }
    const parsed = z
      .object({
        bookingId: z.number().int().positive().nullable().optional(),
        kind: z.enum(["SAFETY", "HARASSMENT", "OTHER"]),
        description: z.string().min(3).max(2000),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.support.reportIncident(
      identity.appUser.id,
      { bookingId: parsed.data.bookingId ?? null, kind: parsed.data.kind, description: parsed.data.description },
      requestId,
    );
  }

  @Post("ratings/:id/appeal")
  async appeal(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your profile first");
    }
    const ratingId = Number.parseInt(idParam, 10);
    if (!Number.isInteger(ratingId) || ratingId <= 0) {
      throw badRequest("id must be a positive integer");
    }
    const parsed = z.object({ appealReason: z.string().min(3).max(500) }).safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    await this.support.appeal(identity.appUser.id, ratingId, parsed.data.appealReason, requestId);
    return { ok: true };
  }
}

/** Business surface: rate workers. */
@Roles("BUSINESS")
@Controller()
export class BusinessSupportController {
  constructor(private readonly support: SupportService) {}

  @Post("ratings")
  async rate(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const parsed = z
      .object({
        bookingId: z.number().int().positive(),
        stars: z.number().int().min(1).max(5),
        comment: z.string().max(500).optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.support.rate(identity.appUser.id, parsed.data, requestId);
  }
}

/** Ops surface: resolve disputes + incidents, see open issues. */
@Roles("OPERATIONS", "ADMIN")
@StaffOnly()
@Controller("ops/support")
export class OpsSupportController {
  constructor(private readonly support: SupportService) {}

  @Get("open")
  async openIssues() {
    return this.support.openIssues();
  }

  @Post("disputes/:id/resolve")
  async resolveDispute(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const disputeId = Number.parseInt(idParam, 10);
    if (!Number.isInteger(disputeId) || disputeId <= 0) {
      throw badRequest("id must be a positive integer");
    }
    const parsed = z
      .object({
        resolution: z.string().min(3).max(1000),
        status: z.enum(["RESOLVED_WORKER", "RESOLVED_BUSINESS", "RESOLVED_SPLIT", "REJECTED"]),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    await this.support.resolveDispute(identity.appUser.id, disputeId, parsed.data, requestId);
    return { ok: true };
  }

  @Post("incidents/:id/resolve")
  async resolveIncident(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const incidentId = Number.parseInt(idParam, 10);
    if (!Number.isInteger(incidentId) || incidentId <= 0) {
      throw badRequest("id must be a positive integer");
    }
    await this.support.resolveIncident(identity.appUser.id, incidentId, requestId);
    return { ok: true };
  }
}
