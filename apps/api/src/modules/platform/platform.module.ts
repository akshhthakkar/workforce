import { Global, Module } from "@nestjs/common";
import { AuditService } from "./audit.service";
import { ConsentService } from "./consent.service";
import { RateLimitService } from "./rate-limit.service";

/** Cross-cutting services every module uses. */
@Global()
@Module({
  providers: [AuditService, ConsentService, RateLimitService],
  exports: [AuditService, ConsentService, RateLimitService],
})
export class PlatformModule {}
