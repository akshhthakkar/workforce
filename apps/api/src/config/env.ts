import { z } from "zod";

/**
 * API environment contract. Validated once at boot; invalid configuration
 * fails fast with a readable list of every issue (no partial boots).
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  APP_VERSION: z.string().min(1).default("0.1.0"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required — see .env.example"),
  // Optional: without a queue backend the API runs in outbox-only mode
  // (tasks are stored; the sweeper triggers them once REDIS_URL exists).
  REDIS_URL: z.string().min(1).optional(),
  // Supabase Auth (ADR 0002). Publishable values by design; without them the
  // authenticated endpoints answer 503 SUPABASE_NOT_CONFIGURED.
  SUPABASE_URL: z.string().min(1).optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  // Razorpay (ADR 0008). Optional: without them the payments endpoints answer
  // 503 PAYMENTS_NOT_CONFIGURED and nothing else degrades. Gate G2 blocks
  // real transactions, not code.
  RAZORPAY_KEY_ID: z.string().min(1).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(1).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1).optional(),
  // Brevo transactional email (Stage 4 notifications). Optional: without it
  // the email adapter log-and-skips — zero cost, nothing else degrades.
  BREVO_API_KEY: z.string().min(1).optional(),
  // The payout sweep records payouts as SENT but transfers no money, so it
  // stays off unless an operator really pays those records out another way.
  AUTO_PAYOUTS_ENABLED: z.enum(["true", "false"]).optional(),
  // Flood protection per client address, and how many proxies sit in front.
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
  // Enables GET /internal/tasks/run for schedulers (Vercel Cron sends it).
  CRON_SECRET: z.string().min(16).optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Validated log levels, derived from the environment schema. */
export type LogLevel = Env["LOG_LEVEL"];

/** Parses and validates an environment. Throws with every issue listed on failure. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A blank line such as `REDIS_URL=` (as in .env.example) means "not set".
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(present);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid API environment configuration — ${issues}`);
  }
  return result.data;
}
