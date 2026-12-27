import "reflect-metadata";
// Must come before anything that creates the database client.
import "./load-env";
import process from "node:process";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { loadEnv } from "./config/env";
import { AppModule } from "./app.module";
import { securityHeaders } from "./common/security-headers";
import { ipRateLimit } from "./common/ip-rate-limit";

async function bootstrap(): Promise<void> {
  const env = loadEnv(); // fail fast on invalid configuration

  // abortOnError: false turns Nest's silent process.exit(1) on fatal boot
  // errors into a normal rejection, so the catch below prints the real
  // reason (the app logger is off during boot; pino owns runtime logging).
  // rawBody keeps the exact request bytes for webhook signature verification
  // (Razorpay HMAC — plan invariant #3).
  try {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: false,
      abortOnError: false,
      rawBody: true,
    });
    app.disable("x-powered-by");
    app.use(securityHeaders);
    app.set("trust proxy", env.TRUST_PROXY_HOPS ?? 1);
    app.use(ipRateLimit(env.RATE_LIMIT_PER_MINUTE ?? 1200));
    app.setGlobalPrefix("api/v1");
    app.enableShutdownHooks();
    await app.listen(env.PORT, "0.0.0.0");
  } catch (error) {
    const reason = error instanceof Error ? error.stack : String(error);
    console.error(`workforce-api failed to boot on port ${env.PORT}:\n${reason ?? error}`);
    process.exitCode = 1;
  }
}

void bootstrap();
