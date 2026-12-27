import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { WriteRateLimitGuard } from "./write-rate-limit.guard";
import { AuditService } from "./audit.service";
import { ConsentService } from "./consent.service";
import { RateLimitService } from "./rate-limit.service";

/** Cross-cutting services every module uses. */
@Global()
@Module({
  providers: [
    AuditService,
    ConsentService,
    RateLimitService,
    { provide: APP_GUARD, useClass: WriteRateLimitGuard },
  ],
  exports: [AuditService, ConsentService, RateLimitService],
})
export class PlatformModule {}
