import { BadRequestException, Body, Controller, Delete, Get, Inject, Post } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { CurrentIdentity, RequestId, Roles } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { businessSignupSchema, workerSignupSchema } from "./signup.dto";
import { ProfilesService } from "./profiles.service";

type ParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: Array<{ message: string }> } };

function parseOrThrow<T>(
  schema: { safeParse: (value: unknown) => ParseResult<T> },
  body: unknown,
): T {
  const result = schema.safeParse(body);
  if (result.success === false) {
    throw new BadRequestException({
      message: result.error.issues.map((issue) => issue.message),
      error: "Bad Request",
      statusCode: 400,
    });
  }
  return result.data;
}

@Controller()
export class ProfilesController {
  constructor(
    private readonly profiles: ProfilesService,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  /** Who am I: Supabase identity, app role once signed up, profile kind. */
  @Get("auth/me")
  async getMe(
    @CurrentIdentity() identity: AuthIdentity,
  ): Promise<{
    email: string | null;
    appUser: { id: number; role: string } | null;
    profileKind: "worker" | "business" | null;
  }> {
    if (identity.appUser === null) {
      return { email: identity.supabase.email, appUser: null, profileKind: null };
    }
    const [worker, business] = await Promise.all([
      this.prisma.workerProfile.findUnique({
        where: { userId: identity.appUser.id },
        select: { id: true },
      }),
      this.prisma.businessProfile.findUnique({
        where: { userId: identity.appUser.id },
        select: { id: true },
      }),
    ]);
    return {
      email: identity.supabase.email,
      appUser: { id: identity.appUser.id, role: identity.appUser.role },
      profileKind: worker !== null ? "worker" : business !== null ? "business" : null,
    };
  }

  /** Minimal worker signup (ADR 0002: no SMS, no bank details, 18+ confirmed). */
  @Post("workers/me")
  async upsertWorker(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ): Promise<{ userId: number }> {
    const input = parseOrThrow(workerSignupSchema, body);
    return this.profiles.upsertWorker(identity, input, requestId);
  }

  @Post("businesses/me")
  async upsertBusiness(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ): Promise<{ userId: number }> {
    const input = parseOrThrow(businessSignupSchema, body);
    return this.profiles.upsertBusiness(identity, input, requestId);
  }
}

/** Worker surface: opt in/out of the managed-staffing backup pool. */
@Roles("WORKER")
@Controller()
export class WorkerBackupPoolController {
  constructor(private readonly profiles: ProfilesService) {}

  @Post("workers/backup-pool")
  async join(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
  ): Promise<{ backupPool: boolean }> {
    return this.profiles.setBackupPool(identity, true, requestId);
  }

  @Delete("workers/backup-pool")
  async leave(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
  ): Promise<{ backupPool: boolean }> {
    return this.profiles.setBackupPool(identity, false, requestId);
  }
}
