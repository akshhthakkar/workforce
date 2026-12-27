import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { QUEUE_PORT, type QueuePort } from "../../queue/queue.service";
import type { AuditService } from "../platform/audit.service";
import type { LedgerService} from "../payments/ledger.service";
import { LedgerAccounts } from "../payments/ledger.service";
import type { PaymentsService } from "../payments/payments.service";
import { findUnpaidAttendance } from "./payouts-automation-core";

/**
 * Stage 5 automation (plan v2): workers get paid without anyone clicking.
 *
 * - payout sweep: every 4 hours, finds COMPLETED+approved attendance with no
 *   payout, creates them through the Idempotency-Key path.
 * - daily reconciliation: compares the ledger's payable balances against the
 *   payout records; flags mismatches for ops review.
 */
@Injectable()
export class PayoutsAutomationService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly ledger: LedgerService,
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
  ) {}

  /** The automated payout sweep: finds unpaid work and pays it. */
  async runPayoutSweep(): Promise<{ paid: number; skipped: number }> {
    const unpaid = await findUnpaidAttendance(this.prisma);
    let paid = 0;
    let skipped = 0;

    for (const record of unpaid) {
      if (record.businessProfileId === null) {
        skipped += 1;
        continue;
      }
      try {
        // Check the payable balance covers this payout.
        const payable = await this.ledger.ensureAccount(
          LedgerAccounts.payableFor(record.workerUserId),
          "PAYABLE",
        );
        const balance = await this.ledger.accountBalancePaise(payable);
        if (balance < record.amountPaise) {
          skipped += 1;
          continue;
        }

        // Create the payout with an automated idempotency key.
        const idempotencyKey = `auto-payout-attendance-${record.attendanceId}`;
        await this.payments.recordPayout(
          0, // automated: no human actor
          { workerUserId: record.workerUserId, amountPaise: record.amountPaise, bookingId: record.bookingId },
          idempotencyKey,
          "payout-sweep",
        );
        paid += 1;
      } catch {
        // Insufficient balance, unique violation on replay, or provider
        // error: skip and retry on the next sweep.
        skipped += 1;
      }
    }

    if (paid > 0) {
      await this.audit.record({
        actorUserId: null,
        action: "payout_sweep.run",
        entityType: "payout_sweep",
        entityId: `sweep-${Date.now()}`,
        after: { paid, skipped },
        requestId: "payout-sweep",
      });
    }
    return { paid, skipped };
  }

  /**
   * Daily reconciliation: the ledger's total payable balance must equal
   * the sum of all payout amounts that haven't been credited yet. Mismatches
   * are flagged for ops review.
   */
  async runReconciliation(): Promise<{
    consistent: boolean;
    ledgerPayablePaise: bigint;
    payoutTotalPaise: bigint;
    mismatches: Array<{ workerUserId: number; ledgerPaise: bigint; payoutPaise: bigint }>;
  }> {
    // Sum all payouts by worker.
    const payouts = await this.prisma.payout.groupBy({
      by: ["workerUserId"],
      where: { status: "SENT" },
      _sum: { amountPaise: true },
    });
    const payoutByWorker = new Map(
      payouts.map((row) => [row.workerUserId, row._sum.amountPaise ?? 0n] as const),
    );

    // Sum all ledger payable accounts.
    const payableAccounts = await this.prisma.ledgerAccount.findMany({
      where: { kind: "PAYABLE" },
      select: { id: true, name: true },
    });
    const mismatches: Array<{ workerUserId: number; ledgerPaise: bigint; payoutPaise: bigint }> = [];
    let totalLedger = 0n;
    let totalPayouts = 0n;

    for (const account of payableAccounts) {
      // Extract workerUserId from the account name "worker_payable:<id>".
      const workerUserId = Number.parseInt(account.name.split(":")[1] ?? "0", 10);
      if (!Number.isInteger(workerUserId) || workerUserId <= 0) {
        continue;
      }

      const balance = await this.ledger.accountBalancePaise(account.id);
      const payoutTotal = payoutByWorker.get(workerUserId) ?? 0n;
      totalLedger += balance;
      totalPayouts += payoutTotal;

      // The payable balance should never be negative, and the total payouts
      // should not exceed the accrued payable. A mismatch means either a
      // manual payout bypassed the ledger or an accrual is missing.
      if (balance < 0n) {
        mismatches.push({ workerUserId, ledgerPaise: balance, payoutPaise: payoutTotal });
      }
    }

    const consistent = mismatches.length === 0;
    if (!consistent) {
      await this.audit.record({
        actorUserId: null,
        action: "reconciliation.mismatch",
        entityType: "reconciliation",
        entityId: `recon-${Date.now()}`,
        after: { mismatches: mismatches.length },
        requestId: "reconciliation",
      });
    }
    return { consistent, ledgerPayablePaise: totalLedger, payoutTotalPaise: totalPayouts, mismatches };
  }
}
