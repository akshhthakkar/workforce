import { createHmac, timingSafeEqual } from "node:crypto";
import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import Razorpay from "razorpay";
import { ENV } from "../../common/tokens";
import type { Env } from "../../config/env";
import {
  type CreateFundOrderInput,
  type FundOrder,
  type PaymentProviderPort,
  type WebhookEvent,
} from "./payment-provider";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: { id?: string; order_id?: string; amount?: number; status?: string } | null;
    } | null;
  };
}

/**
 * The Razorpay Route adapter (ADR 0008). Webhook signatures are HMAC-SHA256
 * over the raw body with RAZORPAY_WEBHOOK_SECRET; event ids dedupe through
 * the ledger idempotency keys upstream. Amounts travel as paise integers.
 */
@Injectable()
export class RazorpayProvider implements PaymentProviderPort {
  private readonly client: Razorpay | null;
  private readonly webhookSecret: string | null;

  constructor(@Inject(ENV) env: Env) {
    const configured =
      env.RAZORPAY_KEY_ID !== undefined &&
      env.RAZORPAY_KEY_ID.length > 0 &&
      env.RAZORPAY_KEY_SECRET !== undefined &&
      env.RAZORPAY_KEY_SECRET.length > 0;
    this.client = configured
      ? new Razorpay({
          key_id: env.RAZORPAY_KEY_ID as string,
          key_secret: env.RAZORPAY_KEY_SECRET as string,
        })
      : null;
    this.webhookSecret =
      env.RAZORPAY_WEBHOOK_SECRET !== undefined && env.RAZORPAY_WEBHOOK_SECRET.length > 0
        ? env.RAZORPAY_WEBHOOK_SECRET
        : null;
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async createFundOrder(input: CreateFundOrderInput): Promise<FundOrder> {
    if (this.client === null) {
      throw new Error("RazorpayProvider used without credentials");
    }
    const order = await this.client.orders.create({
      amount: Number(input.amountPaise),
      currency: "INR",
      receipt: input.receipt,
    });
    return {
      providerOrderId: order.id,
      checkout: { orderId: order.id, currency: order.currency },
    };
  }

  verifyWebhook(rawBody: string | Buffer, signature: string): WebhookEvent | null {
    if (this.webhookSecret === null) {
      return null;
    }
    const body = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
    const expected = createHmac("sha256", this.webhookSecret).update(body).digest("hex");
    const expectedBytes = Buffer.from(expected, "utf8");
    const receivedBytes = Buffer.from(signature, "utf8");
    if (
      expectedBytes.length !== receivedBytes.length ||
      !timingSafeEqual(expectedBytes, receivedBytes)
    ) {
      return null;
    }
    const parsed = parseJson(rawBody) as RazorpayWebhookPayload;
    if (parsed === null || typeof parsed.event !== "string") {
      return null;
    }
    const payment = parsed.payload?.payment?.entity ?? null;
    return {
      // The event id header arrives separately; dedupe upstream uses
      // paymentRef + event type when the header is absent.
      eventId: payment?.id ?? `${parsed.event}:${parsed.payload?.payment?.entity?.order_id ?? "unknown"}`,
      type: parsed.event,
      paymentRef: payment?.id ?? null,
      orderId: payment?.order_id ?? null,
      amountPaise:
        typeof payment?.amount === "number" && Number.isInteger(payment.amount)
          ? BigInt(payment.amount)
          : null,
    };
  }

  async fetchPaymentStatus(providerRef: string): Promise<"PAID" | "FAILED" | "PENDING" | null> {
    if (this.client === null) {
      return null;
    }
    try {
      const payment = await this.client.payments.fetch(providerRef);
      if (payment.status === "captured") {
        return "PAID";
      }
      if (payment.status === "failed") {
        return "FAILED";
      }
      return "PENDING";
    } catch {
      // Never move money on a failed lookup, and do not acknowledge the
      // webhook either: a non-2xx makes the provider deliver it again.
      throw new ServiceUnavailableException("payment status lookup failed");
    }
  }
}

function parseJson(value: string | Buffer): unknown {
  try {
    const text = typeof value === "string" ? value : value.toString("utf8");
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
