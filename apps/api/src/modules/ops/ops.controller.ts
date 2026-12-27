import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
} from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { CurrentIdentity, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import type { AuditService } from "../platform/audit.service";

const verificationSchema = z.object({
  subjectUserId: z.number().int().positive(),
  status: z.enum(["VERIFIED", "REJECTED"]),
  notes: z.string().max(500).optional(),
});

/**
 * Staff console endpoints (plan v2 Stage 1): the workers list with
 * verification state, phone verification by calling, and the businesses list.
 */
@Controller("ops")
@Roles("OPERATIONS", "ADMIN")
@StaffOnly()
export class OpsController {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  @Get("workers")
  async listWorkers(
    @Query() query: unknown,
  ): Promise<{ items: unknown[]; nextCursor: number | null; hasNextPage: boolean }> {
    const parsed = z
      .object({
        cursor: z.coerce.number().int().positive().optional(),
        limit: z.coerce.number().int().min(1).max(100).default(25),
      })
      .safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues.map((issue) => issue.message),
        error: "Bad Request",
        statusCode: 400,
      });
    }

    const rows = await this.prisma.workerProfile.findMany({
      where: parsed.data.cursor !== undefined ? { id: { lt: parsed.data.cursor } } : {},
      orderBy: { id: "desc" },
      take: parsed.data.limit + 1,
      include: {
        user: { select: { id: true, email: true, createdAt: true } },
      },
    });
    const hasNextPage = rows.length > parsed.data.limit;
    const page = hasNextPage ? rows.slice(0, parsed.data.limit) : rows;

    const latestVerifications = await this.prisma.verificationRecord.findMany({
      where: { subjectUserId: { in: page.map((row) => row.user.id) } },
      orderBy: { id: "desc" },
    });
    const verificationByUser = new Map<number, (typeof latestVerifications)[number]>();
    for (const record of latestVerifications) {
      if (!verificationByUser.has(record.subjectUserId)) {
        verificationByUser.set(record.subjectUserId, record);
      }
    }

    const last = page.at(-1);
    return {
      items: page.map((row) => ({
        userId: row.user.id,
        email: row.user.email,
        fullName: row.fullName,
        phone: row.phone,
        area: row.area,
        languages: row.languages,
        createdAt: row.user.createdAt,
        phoneVerification:
          verificationByUser.get(row.user.id) === undefined
            ? null
            : {
                status: verificationByUser.get(row.user.id)?.status ?? null,
                method: verificationByUser.get(row.user.id)?.method ?? null,
                at: verificationByUser.get(row.user.id)?.createdAt ?? null,
              },
      })),
      nextCursor: hasNextPage && last !== undefined ? last.id : null,
      hasNextPage,
    };
  }

  @Get("businesses")
  async listBusinesses(): Promise<{ items: unknown[] }> {
    const rows = await this.prisma.businessProfile.findMany({
      orderBy: { id: "desc" },
      include: { user: { select: { id: true, email: true } } },
    });
    return {
      items: rows.map((row) => ({
        userId: row.user.id,
        email: row.user.email,
        companyName: row.companyName,
        contactName: row.contactName,
        phone: row.phone,
        createdAt: row.createdAt,
      })),
    };
  }

  /** Stage 1 verification: staff confirm a worker's phone by calling (ADR 0002). */
  @Post("verifications")
  async recordVerification(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Body() body: unknown,
  ): Promise<{ id: number }> {
    const parsed = verificationSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues.map((issue) => issue.message),
        error: "Bad Request",
        statusCode: 400,
      });
    }
    if (identity.appUser === null) {
      throw new BadRequestException({
        message: "verifications require a completed staff profile",
        error: "Bad Request",
        statusCode: 400,
      });
    }

    const created = await this.prisma.verificationRecord.create({
      data: {
        subjectUserId: parsed.data.subjectUserId,
        method: "PHONE_CALL",
        status: parsed.data.status,
        verifiedById: identity.appUser.id,
        notes: parsed.data.notes ?? null,
      },
    });
    await this.audit.record({
      actorUserId: identity.appUser.id,
      action: "verification.create",
      entityType: "verification",
      entityId: String(created.id),
      after: { subjectUserId: created.subjectUserId, status: created.status },
      requestId,
    });
    return { id: created.id };
  }

  @Get("verifications")
  async listVerifications(
    @Param() _param: unknown,
    @Query() query: unknown,
  ): Promise<{ items: unknown[] }> {
    const parsed = z
      .object({ subjectUserId: z.coerce.number().int().positive() })
      .safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: parsed.error.issues.map((issue) => issue.message),
        error: "Bad Request",
        statusCode: 400,
      });
    }
    const rows = await this.prisma.verificationRecord.findMany({
      where: { subjectUserId: parsed.data.subjectUserId },
      orderBy: { id: "desc" },
    });
    return { items: rows };
  }
}
