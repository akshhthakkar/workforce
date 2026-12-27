import { BadRequestException, HttpException, Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { AuditService } from "../platform/audit.service";
import { entriesToCsv, toLoggableEntry } from "./pilot-csv";
import {
  pilotEntrySchema,
  pilotEntryUpdateSchema,
  type PilotQuery,
} from "./pilot.dto";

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

/**
 * Manual pilot log with full audit history (plan v2 Stage 1). Corrections are
 * PATCHes — rows are never deleted, so the pilot's history survives into
 * Stage 2's real modules.
 */
@Injectable()
export class PilotLogService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
  ) {}

  async create(
    opsUserId: number,
    input: unknown,
    requestId: string,
  ): Promise<{ id: number }> {
    const entry = parseOrThrow(pilotEntrySchema, input);
    const created = await this.prisma.pilotLogEntry.create({
      data: {
        entryType: entry.entryType,
        workerName: entry.workerName,
        workerPhone: entry.workerPhone,
        payload: entry.payload,
        amountPaise: entry.amountPaise ?? null,
        occurredOn: new Date(`${entry.occurredOn}T00:00:00Z`),
        recordedById: opsUserId,
        note: entry.note ?? null,
      },
    });
    await this.audit.record({
      actorUserId: opsUserId,
      action: "pilot_log.create",
      entityType: "pilot_log",
      entityId: String(created.id),
      after: toLoggableEntry(created),
      requestId,
    });
    return { id: created.id };
  }

  async list(query: PilotQuery): Promise<{
    items: ReturnType<typeof toLoggableEntry>[];
    nextCursor: number | null;
    hasNextPage: boolean;
  }> {
    const rows = await this.prisma.pilotLogEntry.findMany({
      where: {
        ...(query.entryType !== undefined ? { entryType: query.entryType } : {}),
        ...(query.cursor !== undefined ? { id: { lt: query.cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take: query.limit + 1,
    });
    const hasNextPage = rows.length > query.limit;
    const page = hasNextPage ? rows.slice(0, query.limit) : rows;
    const last = page.at(-1);
    return {
      items: page.map((row) => toLoggableEntry(row)),
      nextCursor: hasNextPage && last !== undefined ? last.id : null,
      hasNextPage,
    };
  }

  async update(
    opsUserId: number,
    id: number,
    input: unknown,
    requestId: string,
  ): Promise<void> {
    const patch = parseOrThrow(pilotEntryUpdateSchema, input);
    const before = await this.prisma.pilotLogEntry.findUnique({ where: { id } });
    if (before === null) {
      throw new HttpException(
        { code: "NOT_FOUND", message: `pilot log entry ${id} does not exist` },
        404,
      );
    }
    const after = await this.prisma.pilotLogEntry.update({
      where: { id },
      data: {
        ...(patch.amountPaise !== undefined ? { amountPaise: patch.amountPaise } : {}),
        ...(patch.note !== undefined ? { note: patch.note } : {}),
      },
    });
    await this.audit.record({
      actorUserId: opsUserId,
      action: "pilot_log.update",
      entityType: "pilot_log",
      entityId: String(id),
      before: toLoggableEntry(before),
      after: toLoggableEntry(after),
      requestId,
    });
  }

  async exportCsv(): Promise<string> {
    const rows = await this.prisma.pilotLogEntry.findMany({ orderBy: { id: "asc" } });
    return entriesToCsv(rows);
  }
}
