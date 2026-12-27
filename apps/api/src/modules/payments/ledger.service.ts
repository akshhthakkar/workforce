import { Inject, Injectable } from "@nestjs/common";
import type { Prisma, PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";

/** Account naming (ADR 0008): kind + owner, lazily created via upsert. */
export const LedgerAccounts = {
  escrowFor: (businessProfileId: number) => `business_escrow:${businessProfileId}`,
  payableFor: (workerUserId: number) => `worker_payable:${workerUserId}`,
  PLATFORM_REVENUE: "platform_revenue",
  PROVIDER_CLEARING: "provider_clearing",
  TAX_PAYABLE: "tax_payable",
  REFUNDS: "refunds",
} as const;

export interface PostEntryInput {
  debitAccountId: number;
  creditAccountId: number;
  amountPaise: bigint;
  refType: "FUNDING" | "FEE" | "SHIFT_ACCRUAL" | "PAYOUT" | "REFUND" | "TAX";
  refId: string;
  idempotencyKey: string;
}

/**
 * The append-only double-entry ledger (ADR 0008). Every entry is one
 * balanced transfer; retries with the same idempotency key return the
 * original entry instead of writing a second one; UPDATE/DELETE are
 * rejected by database triggers (sql-migrations/0009).
 */
@Injectable()
export class LedgerService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  /** Creates the account if missing; returns its id. */
  async ensureAccount(name: string, kind: string): Promise<number> {
    // Not upsert: two first-time callers race there and one gets a unique
    // violation. skipDuplicates is ON CONFLICT DO NOTHING.
    await this.prisma.ledgerAccount.createMany({
      data: [{ name, kind }],
      skipDuplicates: true,
    });
    const account = await this.prisma.ledgerAccount.findUniqueOrThrow({ where: { name } });
    return account.id;
  }

  async accountBalancePaise(
    accountId: number,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<bigint> {
    const debits = await db.ledgerEntry.aggregate({
      where: { debitAccountId: accountId },
      _sum: { amountPaise: true },
    });
    const credits = await db.ledgerEntry.aggregate({
      where: { creditAccountId: accountId },
      _sum: { amountPaise: true },
    });
    return (credits._sum.amountPaise ?? 0n) - (debits._sum.amountPaise ?? 0n);
  }

  /**
   * Posts one balanced entry. Idempotent on the key: a replay returns the
   * original entry (plan invariant #3). Amounts must be positive integers.
   */
  async postEntry(
    input: PostEntryInput,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<{ entryId: number; replayed: boolean }> {
    if (input.amountPaise <= 0n) {
      throw new Error("ledger amounts must be positive paise integers");
    }
    const existing = await db.ledgerEntry.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      select: { id: true },
    });
    if (existing !== null) {
      return { entryId: existing.id, replayed: true };
    }
    try {
      const entry = await db.ledgerEntry.create({
        data: {
          debitAccountId: input.debitAccountId,
          creditAccountId: input.creditAccountId,
          amountPaise: input.amountPaise,
          refType: input.refType,
          refId: input.refId,
          idempotencyKey: input.idempotencyKey,
        },
        select: { id: true },
      });
      return { entryId: entry.id, replayed: false };
    } catch (error) {
      // Two concurrent posts of the same key raced the unique index: the
      // winner's entry is the truth, return it as a replay.
      const raced = await this.prisma.ledgerEntry.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      if (raced !== null) {
        return { entryId: raced.id, replayed: true };
      }
      throw error;
    }
  }
}

/** Serializes for audit rows without BigInt JSON crashes. */
export function toLoggableEntry(entry: Prisma.LedgerEntryGetPayload<Record<string, never>>): Prisma.InputJsonValue {
  return {
    id: entry.id,
    refType: entry.refType,
    refId: entry.refId,
    amountPaise: entry.amountPaise.toString(),
  };
}
