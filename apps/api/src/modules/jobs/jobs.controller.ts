import { BadRequestException, Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { Public, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import { CurrentIdentity } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { createJobSchema, jobFeedQuerySchema } from "./jobs.dto";
import type { JobsService } from "./jobs.service";

type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: Array<{ message: string }> } };

function parseOrThrow<T>(schema: { safeParse: (value: unknown) => ParseResult<T> }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException({
      message: result.error.issues.map((issue) => issue.message),
      error: "Bad Request",
      statusCode: 400,
    });
  }
  return result.data;
}

function requirePositiveInt(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestException({
      message: "id must be a positive integer",
      error: "Bad Request",
      statusCode: 400,
    });
  }
  return parsed;
}

/**
 * Public job browsing — the plan lets workers browse before signing up.
 * Only APPROVED listings appear; venue names stay masked to confirmed
 * bookings (the worker passes workerConfirmed=1 from a booking link).
 */
@Public()
@Controller()
export class PublicJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get("jobs/feed")
  async feed(@Query() query: unknown) {
    const parsed = jobFeedQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues.map((issue) => issue.message),
        error: "Bad Request",
        statusCode: 400,
      });
    }
    return this.jobs.feed(parsed.data);
  }

  @Get("jobs/:id")
  async detail(@Param("id") idParam: string, @Query() query: unknown) {
    const id = requirePositiveInt(idParam);
    const parsed = z
      .object({ workerConfirmed: z.enum(["1"]).optional() })
      .safeParse(query);
    return this.jobs.jobDetail(id, {
      businessUserId: null,
      isStaff: false,
      workerConfirmedOnJob: parsed.success && parsed.data.workerConfirmed === "1",
    });
  }
}

/** Businesses post jobs, track their own jobs and review applicants. */
@Roles("BUSINESS")
@Controller()
export class BusinessJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post("jobs")
  async create(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw new BadRequestException({
        message: "complete your business profile first",
        error: "Bad Request",
        statusCode: 400,
      });
    }
    const input = parseOrThrow(createJobSchema, body);
    return this.jobs.createJob(identity.appUser.id, input, requestId);
  }

  @Get("jobs/mine")
  async mine(@CurrentIdentity() identity: AuthIdentity) {
    if (identity.appUser === null) {
      throw new BadRequestException({
        message: "complete your business profile first",
        error: "Bad Request",
        statusCode: 400,
      });
    }
    return this.jobs.myJobs(identity.appUser.id);
  }

  @Get("jobs/:id/applications")
  async applications(@CurrentIdentity() identity: AuthIdentity, @Param("id") idParam: string) {
    if (identity.appUser === null) {
      throw new BadRequestException({
        message: "complete your business profile first",
        error: "Bad Request",
        statusCode: 400,
      });
    }
    const id = requirePositiveInt(idParam);
    return this.jobs.jobApplications(identity.appUser.id, id);
  }
}

/** Staff moderation: SUBMITTED → APPROVED/REJECTED (listing safety). */
@Roles("OPERATIONS", "ADMIN")
@StaffOnly()
@Controller("ops")
export class OpsJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post("jobs/:id/moderate")
  async moderate(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Param("id") idParam: string,
    @Body() body: unknown,
  ) {
    const parsed = z.object({ approve: z.boolean() }).safeParse(body);
    if (!parsed.success || identity.appUser === null) {
      throw new BadRequestException({
        message: "approve must be true or false",
        error: "Bad Request",
        statusCode: 400,
      });
    }
    const id = requirePositiveInt(idParam);
    await this.jobs.moderateJob(identity.appUser.id, id, parsed.data.approve, requestId);
    return { ok: true };
  }
}
