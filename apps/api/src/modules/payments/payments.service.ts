import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { ENV } from "../../common/tokens";
import type { Env } from "../../config/env";
import type { AuditService } from "../platform/audit.service";
import type { LedgerService } from "./ledger.service";
import { LedgerAccounts } from "./ledger.service";
import {
  PAYMENT_PROVIDER,
  type FundOrder,
  type PaymentProviderPort,
} from "./payment-provider";

/** The platform service fee: 20% of the shift pay (plan's assumption to tune). */
export const FEE_NUMERATOR = 20n;
export const FEE_DENOMINATOR = 100n;

function paymentsProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/**
 * Payments (ADR 0008): businesses fund intents, the provider webhook
 * confirms and posts the balanced ledger entries, completed approved
 * attendance accrues worker payables, payouts are manual finance actions,
 * invoices are itemised pay/fee/tax. Bank details live at the provider.
 */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(ENV) private readonly env: Env,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProviderPort,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  async createFundIntent(
    businessUserId: number,
    input: { jobId: number; amountPaise: bigint; idempotencyKey: string },
    requestId: string,
  ): Promise<{ intentId: number; checkout: FundOrder["checkout"] | null }> {
    if (!this.provider.isConfigured()) {
      throw paymentsProblem(
        503,
        "PAYMENTS_NOT_CONFIGURED",
        "the payment provider is not configured on this deployment (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)",
      );
    }
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw paymentsProblem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }

    const existing = await this.prisma.paymentIntent.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing !== null) {
      return {
        intentId: existing.id,
        checkout: existing.providerRef !== null ? { orderId: existing.providerRef } : null,
      };
    }

    const intent = await this.prisma.paymentIntent.create({
      data: {
        businessProfileId: profile.id,
        jobId: input.jobId,
        amountPaise: input.amountPaise,
        idempotencyKey: input.idempotencyKey,
      },
    });

    const order = await this.provider.createFundOrder({
      amountPaise: input.amountPaise,
      receipt: `intent-${intent.id}`,
    });
    await this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { providerRef: order.providerOrderId },
    });
    await this.audit.record({
      actorUserId: businessUserId,
      action: "payment_intent.create",
      entityType: "payment_intent",
      entityId: String(intent.id),
      after: { jobId: input.jobId, amountPaise: input.amountPaise.toString() },
      requestId,
    });
    return { intentId: intent.id, checkout: order.checkout };
  }

  /**
   * The confirmed funding webhook: one FUNDING entry (provider clearing →
   * escrow) and one FEE entry (escrow → platform revenue), both idempotent
   * on the payment ref. Provider status is re-checked before anything posts.
   * The webhook's orderId maps to the intent's providerRef (audit #1).
   */
  async settleFunding(input: {
    providerRef: string;
    orderId: string | null;
    amountPaise: bigint;
  }): Promise<{ posted: boolean }> {
    const status = await this.provider.fetchPaymentStatus(input.providerRef);
    if (status !== "PAID") {
      return { posted: false };
    }

    // The intent stores the Razorpay ORDER id (createFundOrder); the webhook
    // reports the PAYMENT id. Look up by orderId, not paymentRef (audit #1).
    const intent = input.orderId !== null
      ? await this.prisma.paymentIntent.findUnique({
          where: { providerRef: input.orderId },
        })
      : await this.prisma.paymentIntent.findUnique({
          where: { providerRef: input.providerRef },
        });
    if (intent === null) {
      return { posted: false };
    }
    if (intent.status === "PAID") {
      return { posted: true };
    }

    // Cross-check: the webhook amount must match the intent's stored amount
    // (audit #9 — never trust the event payload's amount).
    if (input.amountPaise !== intent.amountPaise) {
      return { posted: false };
    }

    const clearing = await this.ledger.ensureAccount(LedgerAccounts.PROVIDER_CLEARING, "CLEARING");
    const escrow = await this.ledger.ensureAccount(
      LedgerAccounts.escrowFor(intent.businessProfileId),
      "ESCROW",
    );
    const revenue = await this.ledger.ensureAccount(LedgerAccounts.PLATFORM_REVENUE, "REVENUE");

    await this.ledger.postEntry({
      debitAccountId: clearing,
      creditAccountId: escrow,
      amountPaise: input.amountPaise,
      refType: "FUNDING",
      refId: input.providerRef,
      idempotencyKey: `funding:${input.providerRef}`,
    });

    const feePaise = (input.amountPaise * FEE_NUMERATOR) / FEE_DENOMINATOR;
    await this.ledger.postEntry({
      debitAccountId: escrow,
      creditAccountId: revenue,
      amountPaise: feePaise,
      refType: "FEE",
      refId: input.providerRef,
      idempotencyKey: `fee:${input.providerRef}`,
    });

    await this.prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { status: "PAID" },
    });
    await this.prisma.invoice.create({
      data: {
        businessProfileId: intent.businessProfileId,
        paymentIntentId: intent.id,
        payPaise: input.amountPaise - feePaise,
        feePaise,
        taxPaise: 0n,
        status: "PAID",
      },
    });
    return { posted: true };
  }

  /** Completed + approved attendance accrues the worker's payable. */
  async accrueForAttendance(input: {
    attendanceId: number;
    bookingId: number;
    workerUserId: number;
    businessProfileId: number;
    amountPaise: bigint;
  }): Promise<void> {
    const dispute = await this.prisma.attendanceRecord.findUnique({
      where: { bookingId: input.bookingId },
      select: { status: true },
    });
    if (dispute !== null && dispute.status === "DISPUTED") {
      return;
    }
    const escrow = await this.ledger.ensureAccount(
      LedgerAccounts.escrowFor(input.businessProfileId),
      "ESCROW",
    );
    const payable = await this.ledger.ensureAccount(
      LedgerAccounts.payableFor(input.workerUserId),
      "PAYABLE",
    );
    await this.ledger.postEntry({
      debitAccountId: escrow,
      creditAccountId: payable,
      amountPaise: input.amountPaise,
      refType: "SHIFT_ACCRUAL",
      refId: `attendance:${input.attendanceId}`,
      idempotencyKey: `accrual:attendance:${input.attendanceId}`,
    });
  }

  /** Manual payout by finance: payable → clearing, status SENT on success.
   *  Idempotent on the caller's key (invariant #3, audit #3). */
  async recordPayout(
    financeUserId: number,
    input: { workerUserId: number; amountPaise: bigint; bookingId: number | null },
    idempotencyKey: string,
    requestId: string,
  ): Promise<{ payoutId: number }> {
    // Replay: the caller's idempotency key returns the original payout.
    const existingPayout = await this.prisma.payout.findFirst({
      where: { providerRef: idempotencyKey },
      select: { id: true },
    });
    if (existingPayout !== null) {
      return { payoutId: existingPayout.id };
    }

    const payable = await this.ledger.ensureAccount(
      LedgerAccounts.payableFor(input.workerUserId),
      "PAYABLE",
    );
    const clearing = await this.ledger.ensureAccount(LedgerAccounts.PROVIDER_CLEARING, "CLEARING");
    const balance = await this.ledger.accountBalancePaise(payable);
    if (balance < input.amountPaise) {
      throw paymentsProblem(
        409,
        "INSUFFICIENT_PAYABLE",
        `the worker's payable balance is ${balance.toString()} paise`,
      );
    }

    const payout = await this.prisma.payout.create({
      data: {
        workerUserId: input.workerUserId,
        bookingId: input.bookingId,
        amountPaise: input.amountPaise,
        status: "SENT",
        providerRef: idempotencyKey,
      },
    });
    await this.ledger.postEntry({
      debitAccountId: payable,
      creditAccountId: clearing,
      amountPaise: input.amountPaise,
      refType: "PAYOUT",
      refId: `payout:${payout.id}`,
      idempotencyKey,
    });
    await this.audit.record({
      actorUserId: financeUserId,
      action: "payout.create",
      entityType: "payout",
      entityId: String(payout.id),
      after: { workerUserId: input.workerUserId, amountPaise: input.amountPaise.toString() },
      requestId,
    });
    return { payoutId: payout.id };
  }

  /** The business Bills view. */
  async businessInvoices(businessUserId: number) {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { userId: businessUserId },
      select: { id: true },
    });
    if (profile === null) {
      throw paymentsProblem(403, "PROFILE_INCOMPLETE", "complete your business profile first");
    }
    const rows = await this.prisma.invoice.findMany({
      where: { businessProfileId: profile.id },
      orderBy: { id: "desc" },
      take: 50,
    });
    return {
      items: rows.map((row) => ({
        invoiceId: row.id,
        status: row.status,
        payRupees: Number(row.payPaise) / 100,
        feeRupees: Number(row.feePaise) / 100,
        taxRupees: Number(row.taxPaise) / 100,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /** The worker Money view: payables earned, payouts sent. */
  async workerMoney(workerUserId: number) {
    const payableName = LedgerAccounts.payableFor(workerUserId);
    const account = await this.prisma.ledgerAccount.findUnique({
      where: { name: payableName },
      select: { id: true },
    });
    const payablePaise =
      account === null ? 0n : await this.ledger.accountBalancePaise(account.id);

    const payouts = await this.prisma.payout.findMany({
      where: { workerUserId },
      orderBy: { id: "desc" },
      take: 25,
    });
    return {
      payableRupees: Number(payablePaise) / 100,
      payouts: payouts.map((row) => ({
        payoutId: row.id,
        amountRupees: Number(row.amountPaise) / 100,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }
}

