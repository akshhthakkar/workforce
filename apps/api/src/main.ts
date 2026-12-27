import "reflect-metadata";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { loadEnv } from "./config/env";
import { AppModule } from "./app.module";
import { securityHeaders } from "./common/security-headers";

/**
 * Loads the monorepo root .env when the platform has not injected a real
 * environment. __dirname sits three levels below the repo root in both the
 * src/ and dist/ layouts, so one path covers watch mode and production.
 */
function loadRootEnvIfPresent(): void {
  if (process.env.DATABASE_URL) {
    return;
  }
  const rootEnvPath = path.resolve(__dirname, "../../../.env");
  if (!existsSync(rootEnvPath)) {
    return;
  }
  try {
    process.loadEnvFile(rootEnvPath);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse ${rootEnvPath}: ${reason}`);
  }
}

async function bootstrap(): Promise<void> {
  loadRootEnvIfPresent();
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
