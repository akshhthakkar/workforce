import { BadRequestException, Body, Controller, Get, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { CurrentIdentity, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import type { StaffingService } from "./staffing.service";
import { staffingRequestSchema, quoteSchema } from "./staffing.dto";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({ message, error: "Bad Request", statusCode: 400 });
}

function parseOrThrow<T>(schema: { parse: (v: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value);
  } catch (error) {
    const issues =
      error instanceof Error && "issues" in error
        ? (error as { issues: Array<{ message: string }> }).issues
        : [{ message: "invalid input" }];
    throw new BadRequestException({
      message: issues.map((issue) => issue.message).join("; "),
      error: "Bad Request",
      statusCode: 400,
    });
  }
}
/** Business surface: request managed staffing, approve/reject quotes. */
@Roles("BUSINESS")
@Controller()
export class BusinessStaffingController {
  constructor(private readonly staffing: StaffingService) {}

  @Post("staffing-orders")
  async request(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const input = parseOrThrow(staffingRequestSchema, body);
    return this.staffing.request(identity.appUser.id, input, requestId);
  }

  @Get("staffing-orders/mine")
  async mine(@CurrentIdentity() identity: AuthIdentity) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    return this.staffing.myOrders(identity.appUser.id);
  }

  @Post("staffing-orders/:id/approve")
  async approve(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const id = Number.parseInt(idParam, 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest("id must be a positive integer");
    }
    return this.staffing.approve(identity.appUser.id, id, requestId);
  }

  @Post("staffing-orders/:id/reject")
  async reject(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    const id = Number.parseInt(idParam, 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest("id must be a positive integer");
    }
    await this.staffing.reject(identity.appUser.id, id, requestId);
    return { ok: true };
  }
}

/** Ops surface: quote staffing orders, run replacements. */
@Roles("OPERATIONS", "ADMIN")
@StaffOnly()
@Controller("ops/staffing")
export class OpsStaffingController {
  constructor(private readonly staffing: StaffingService) {}

  @Get("orders")
  async queue() {
    return this.staffing.ordersForOps();
  }

  @Post("orders/:id/quote")
  async quote(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const id = Number.parseInt(idParam, 10);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest("id must be a positive integer");
    }
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      throw badRequest("quotedRupees is required");
    }
    await this.staffing.quote(
      identity.appUser.id,
      id,
      BigInt(parsed.data.quotedRupees * 100),
      requestId,
    );
    return { ok: true };
  }

  @Post("replacements")
  async replace(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    const parsed = z.object({ bookingId: z.number().int().positive() }).safeParse(body);
    if (!parsed.success) {
      throw badRequest("bookingId must be a positive integer");
    }
    return this.staffing.replace(identity.appUser.id, parsed.data.bookingId, requestId);
  }
}
