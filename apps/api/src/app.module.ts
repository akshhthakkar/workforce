import { Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { AllExceptionsFilter } from "./common/http-exception.filter";
import { type Logger } from "./common/logger";
import { LoggingInterceptor } from "./common/logging.interceptor";
import { RequestIdInterceptor } from "./common/request-id.interceptor";
import { LOGGER } from "./common/tokens";
import { ConfigModule } from "./config/config.module";
import { HealthModule } from "./modules/health/health.module";
import { PrismaModule } from "./prisma/prisma.module";
import { QueueModule } from "./queue/queue.module";

@Module({
  imports: [ConfigModule, HealthModule, PrismaModule, QueueModule],
  providers: [
    {
      provide: APP_FILTER,
      useFactory: (logger: Logger) => new AllExceptionsFilter(logger),
      inject: [LOGGER],
    },
    { provide: APP_INTERCEPTOR, useValue: new RequestIdInterceptor() },
    {
      provide: APP_INTERCEPTOR,
      useFactory: (logger: Logger) => new LoggingInterceptor(logger),
      inject: [LOGGER],
    },
  ],
})
export class AppModule {}
