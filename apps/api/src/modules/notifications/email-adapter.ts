import { Inject, Injectable } from "@nestjs/common";
import type { Logger } from "../../common/logger";
import { ENV, LOGGER } from "../../common/tokens";
import type { Env } from "../../config/env";

/**
 * The email boundary (ADR 0005): every provider sits behind this port.
 * The Brevo adapter is the first implementation; without BREVO_API_KEY it
 * log-and-skips — the Stage 4 plan runs notifications at zero cost, and
 * nothing else degrades when no provider is configured.
 */
export interface EmailAdapterPort {
  isConfigured(): boolean;
  sendEmail(input: { to: string; subject: string; body: string }): Promise<void>;
}

export const EMAIL_ADAPTER = Symbol("EMAIL_ADAPTER");

/**
 * The parts of a fetch response used here. Declared locally because the global
 * `Response` type differs between type-check setups (Vercel's lacks it).
 */
interface SendResult {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const BREVO_TIMEOUT_MS = 10_000;
/** Brevo requires a sender verified in its dashboard; one place to change it. */
const BREVO_SENDER = { name: "Workforce", email: "no-reply@workforce.app" };

@Injectable()
export class LogEmailAdapter implements EmailAdapterPort {
  private readonly apiKey: string | null;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(LOGGER) private readonly logger: Logger,
  ) {
    this.apiKey = env.BREVO_API_KEY ?? null;
  }

  isConfigured(): boolean {
    return this.apiKey !== null;
  }

  async sendEmail(input: { to: string; subject: string; body: string }): Promise<void> {
    if (this.apiKey === null) {
      // Zero-cost stage: with no provider, notifications log-and-skip. The
      // subject is safe to log; the recipient and body stay out of logs
      // (AGENTS.md invariant #6: no personal data in logs).
      this.logger.info(
        { subject: input.subject },
        "notification email skipped (no provider configured)",
      );
      return;
    }

    // Node's global fetch — no SDK dependency behind this port.
    const response = (await fetch(BREVO_SEND_URL, {
      method: "POST",
      headers: {
        "api-key": this.apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: BREVO_SENDER,
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.body,
      }),
      // Every external call gets a timeout (plan item #29): a stuck send
      // must never hold the queue worker.
      signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
    })) as unknown as SendResult;

    if (!response.ok) {
      // Throw with the provider status so the outbox row records the real
      // reason and the task retries with backoff.
      const detail = await response.text();
      throw new Error(`Brevo email send failed (${response.status}): ${detail.slice(0, 200)}`);
    }
  }
}
