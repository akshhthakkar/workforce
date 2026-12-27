import { Global, Module } from "@nestjs/common";
import { createLogger, type Logger } from "../common/logger";
import { ENV, LOGGER } from "../common/tokens";
import { loadEnv, type Env } from "./env";

/**
 * Validates the environment once and exposes it — plus the logger it
 * configures — to every module. Global so feature modules can @Inject(ENV)
 * and @Inject(LOGGER) without importing anything.
 */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: (): Env => loadEnv() },
    {
      provide: LOGGER,
      useFactory: (env: Env): Logger => createLogger(env.LOG_LEVEL),
      inject: [ENV],
    },
  ],
  exports: [ENV, LOGGER],
})
export class ConfigModule {}
