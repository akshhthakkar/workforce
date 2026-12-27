import { Injectable, type NestInterceptor, type ExecutionContext, type CallHandler } from "@nestjs/common";
import { tap } from "rxjs";
import type { Logger } from "../common/logger";

/** The plan's p95 latency alert threshold (Stage 5). */
export const LATENCY_ALERT_MS = 500;

/**
 * Logs a warning whenever a request takes longer than LATENCY_ALERT_MS —
 * the plan's p95 target. Sentry picks these up if configured; otherwise
 * they surface in the pino log stream for the uptime dashboard to alert on.
 */
@Injectable()
export class LatencyInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType<string>() !== "http") {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<{
      method?: string;
      path?: string;
      requestId?: string;
    }>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - startedAt;
        if (durationMs > LATENCY_ALERT_MS) {
          this.logger.warn(
            {
              requestId: request.requestId,
              method: request.method,
              path: request.path,
              durationMs,
              thresholdMs: LATENCY_ALERT_MS,
            },
            "request exceeded latency threshold",
          );
        }
      }),
    );
  }
}
