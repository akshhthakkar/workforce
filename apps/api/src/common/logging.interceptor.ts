import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from "@nestjs/common";
import type { Response } from "express";
import { type Observable, tap } from "rxjs";
import type { Logger } from "./logger";
import { type RequestWithId } from "./request-id.interceptor";

/**
 * Logs one line per completed request: method, path, status, duration and
 * request ID. Paths only — no query strings, no personal data. Failed requests
 * are logged by the exception filter together with their problem document.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType<string>() !== "http") {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        this.logger.info(
          {
            requestId: request.requestId,
            method: request.method,
            path: request.path,
            status: response.statusCode,
            durationMs: Date.now() - startedAt,
          },
          "request completed",
        );
      }),
    );
  }
}
