import type {
  RawBodyRequest} from "@nestjs/common";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { Public, RequestId, Roles, StaffOnly } from "../identity/auth.decorators";
import { CurrentIdentity } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { PAYMENT_PROVIDER, type PaymentProviderPort } from "./payment-provider";
import { PaymentsService } from "./payments.service";
import { LedgerService } from "./ledger.service";
import { Inject } from "@nestjs/common";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import type { PrismaClient } from "@prisma/client";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({ message, error: "Bad Request", statusCode: 400 });
}

/** Business surface: fund a job, see invoices. */
@Roles("BUSINESS")
@Controller()
export class BusinessPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post("payments/fund-intent")
  async createFundIntent(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    if (idempotencyKey === undefined || !/^[A-Za-z0-9_-]{8,64}$/.test(idempotencyKey)) {
      throw badRequest("Idempotency-Key header is required (8-64 url-safe characters)");
    }
    const parsed = z
      .object({
        jobId: z.number().int().positive(),
        amountRupees: z.number().int().positive().max(10_000_000),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest("jobId and amountRupees (whole rupees) are required");
    }
    return this.payments.createFundIntent(
      identity.appUser.id,
      {
        jobId: parsed.data.jobId,
        amountPaise: BigInt(parsed.data.amountRupees * 100),
        idempotencyKey,
      },
      requestId,
    );
  }

  @Get("billing/invoices")
  async invoices(@CurrentIdentity() identity: AuthIdentity) {
    if (identity.appUser === null) {
      throw badRequest("complete your business profile first");
    }
    return this.payments.businessInvoices(identity.appUser.id);
  }
}

/** Worker surface: the Money tab. */
@Roles("WORKER")
@Controller()
export class WorkerPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get("money")
  async money(@CurrentIdentity() identity: AuthIdentity) {
    if (identity.appUser === null) {
      throw badRequest("complete your worker profile first");
    }
    return this.payments.workerMoney(identity.appUser.id);
  }
}

/** Finance surface: manual payouts. */
@Roles("FINANCE", "ADMIN")
@StaffOnly()
@Controller("ops/payments")
export class FinancePaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post("payouts")
  async recordPayout(
    @CurrentIdentity() identity: AuthIdentity,
    @RequestId() requestId: string,
    @Headers("idempotency-key") idempotencyKey: string | undefined,
    @Body() body: unknown,
  ) {
    if (identity.appUser === null) {
      throw badRequest("complete your staff profile first");
    }
    // Invariant #3: every mutating money endpoint requires an Idempotency-Key.
    if (idempotencyKey === undefined || !/^[A-Za-z0-9_-]{8,64}$/.test(idempotencyKey)) {
      throw badRequest("Idempotency-Key header is required (8-64 url-safe characters)");
    }
    const parsed = z
      .object({
        workerUserId: z.number().int().positive(),
        amountRupees: z.number().int().positive(),
        bookingId: z.number().int().positive().nullable().optional(),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.payments.recordPayout(
      identity.appUser.id,
      {
        workerUserId: parsed.data.workerUserId,
        amountPaise: BigInt(parsed.data.amountRupees * 100),
        bookingId: parsed.data.bookingId ?? null,
      },
      idempotencyKey,
      requestId,
    );
  }
}

/**
 * The provider webhook (plan invariant #3): raw-body signature verification,
 * dedupe through the ledger idempotency keys, provider status checked
 * before any state moves.
 */
@Public()
@Controller("webhooks")
export class PaymentsWebhookController {
  constructor(
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProviderPort,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly payments: PaymentsService,
    private readonly ledger: LedgerService,
  ) {}

  @Post("razorpay")
  async razorpay(
    @Req() request: RawBodyRequest<Request>,
    @Headers("x-razorpay-signature") signature: string | undefined,
  ) {
    if (signature === undefined || request.rawBody === undefined) {
      throw badRequest("missing raw body or signature");
    }
    if (!this.provider.isConfigured()) {
      // Ignore webhooks on unconfigured deployments: no state to settle.
      return { ok: true };
    }
    const event = this.provider.verifyWebhook(request.rawBody, signature);
    if (event === null) {
      throw badRequest("signature verification failed");
    }
    if (event.type !== "payment.captured" || event.paymentRef === null) {
      return { ok: true };
    }

    // The replay check happens inside settleFunding via the ledger keys and
    // the intent status — repeated deliveries are safe by construction.
    // Look up the intent for the audit, but don't gate the settlement on it —
    // settleFunding does its own orderId/providerRef lookup.
    const posted = await this.payments.settleFunding({
      providerRef: event.paymentRef,
      orderId: event.orderId,
      amountPaise: event.amountPaise ?? 0n,
    });
    return { ok: true, posted: posted.posted };
  }
}
