/**
 * The payments boundary (ADR 0005): every provider sits behind this port.
 * The Razorpay Route adapter is the first implementation; Gate G2 (the
 * payment partner decision + CA sign-off) blocks real transactions, not
 * code — without credentials the payments endpoints answer
 * 503 PAYMENTS_NOT_CONFIGURED and nothing else degrades.
 */
export interface CreateFundOrderInput {
  amountPaise: bigint;
  /** Provider-side idempotency: our payment intent id. */
  receipt: string;
}

export interface FundOrder {
  providerOrderId: string;
  /** The provider's checkout parameters the client needs. */
  checkout: Record<string, string>;
}

export interface WebhookEvent {
  eventId: string;
  type: string;
  paymentRef: string | null;
  orderId: string | null;
  amountPaise: bigint | null;
}

export interface PaymentProviderPort {
  isConfigured(): boolean;
  createFundOrder(input: CreateFundOrderInput): Promise<FundOrder>;
  /** Verifies the webhook signature against the raw body. */
  verifyWebhook(rawBody: string | Buffer, signature: string): WebhookEvent | null;
  /** Re-checks the provider's own state before any retry moves money. */
  fetchPaymentStatus(providerRef: string): Promise<"PAID" | "FAILED" | "PENDING" | null>;
}

export const PAYMENT_PROVIDER = Symbol("PAYMENT_PROVIDER");
