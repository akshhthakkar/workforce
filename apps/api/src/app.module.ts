import { Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { AllExceptionsFilter } from "./common/http-exception.filter";
import { createLogger, type Logger } from "./common/logger";
import { LoggingInterceptor } from "./common/logging.interceptor";
import { LatencyInterceptor } from "./common/latency.interceptor";
import { RequestIdInterceptor } from "./common/request-id.interceptor";
import { ENV, LOGGER } from "./common/tokens";
import { ConfigModule } from "./config/config.module";
import { loadEnv, type Env } from "./config/env";
import { HealthModule } from "./modules/health/health.module";
import { IdentityModule } from "./modules/identity/identity.module";
import { JobsModule } from "./modules/jobs/jobs.module";
import { BookingModule } from "./modules/booking/booking.module";
import { AttendanceModule } from "./modules/attendance/attendance.module";
import { NotificationModule } from "./modules/notifications/notification.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { StaffingModule } from "./modules/staffing/staffing.module";
import { SupportModule } from "./modules/support/support.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { PayoutsAutomationModule } from "./modules/payouts-automation/payouts-automation.module";
import { OpsModule } from "./modules/ops/ops.module";
import { PilotModule } from "./modules/pilot/pilot.module";
import { PlatformModule } from "./modules/platform/platform.module";
import { ProfilesModule } from "./modules/profiles/profiles.module";
import { PrismaModule } from "./prisma/prisma.module";
import { QueueModule } from "./queue/queue.module";

@Module({
  imports: [
    ConfigModule,
    IdentityModule,
    PlatformModule,
    HealthModule,
    PrismaModule,
    QueueModule,
    ProfilesModule,
    JobsModule,
    BookingModule,
    AttendanceModule,
    NotificationModule,
    PaymentsModule,
    StaffingModule,
    SupportModule,
    ReportsModule,
    PayoutsAutomationModule,
    PilotModule,
    OpsModule,
  ],
  providers: [
    { provide: ENV, useFactory: (): Env => loadEnv() },
    {
      provide: LOGGER,
      useFactory: (env: Env): Logger => createLogger(env.LOG_LEVEL),
      inject: [ENV],
    },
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
    {
      provide: APP_INTERCEPTOR,
      useFactory: (logger: Logger) => new LatencyInterceptor(logger),
      inject: [LOGGER],
    },
  ],
})
export class AppModule {}
