import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import type { Observable } from "rxjs";

export const REQUEST_ID_HEADER = "x-request-id";

/** Acceptable incoming request IDs: opaque tokens, no log-injection characters. */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export interface RequestWithId extends Request {
  requestId?: string;
}

/**
 * Assigns every request an ID: a well-formed incoming x-request-id when
 * present, otherwise a fresh UUID. The ID is echoed on the response header
 * and carried into logs and problem documents for correlation.
 */
@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();

    const incoming = request.headers[REQUEST_ID_HEADER];
    const incomingId = typeof incoming === "string" ? incoming : undefined;
    const requestId =
      incomingId !== undefined && REQUEST_ID_PATTERN.test(incomingId) ? incomingId : randomUUID();

    request.requestId = requestId;
    response.setHeader(REQUEST_ID_HEADER, requestId);
    return next.handle();
  }
}
