import { Catch, type ArgumentsHost, type ExceptionFilter, HttpException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { STATUS_CODES } from "node:http";
import type { Response } from "express";
import { PROBLEM_CONTENT_TYPE, type ProblemDetails } from "@workforce/types";
import type { Logger } from "./logger";
import { problemFromException } from "./problem-details";
import { REQUEST_ID_HEADER, type RequestWithId } from "./request-id.interceptor";

/**
 * Converts every unhandled exception into an RFC 7807 problem document.
 * Client errors (4xx) are logged as warnings, server errors as errors with
 * the exception attached. Unknown errors return a clean 500 — internals and
 * stack traces never reach the response body.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType<string>() !== "http") {
      return;
    }

    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();

    // The request-id interceptor normally assigned one already; fall back
    // for errors thrown before it ran.
    const requestId = request.requestId ?? randomUUID();
    request.requestId = requestId;

    if (response.headersSent) {
      this.logger.error({ requestId, err: exception }, "exception after response was sent");
      return;
    }

    response.setHeader(REQUEST_ID_HEADER, requestId);

    if (exception instanceof HttpException) {
      const problem = problemFromException(exception, request.originalUrl, requestId);
      if (problem.status >= 500) {
        this.logger.error({ problem, err: exception }, "request failed");
      } else {
        this.logger.warn({ problem }, "request failed");
      }
      response.status(problem.status).type(PROBLEM_CONTENT_TYPE).json(problem);
      return;
    }

    this.logger.error({ requestId, err: exception }, "unhandled exception");
    const problem: ProblemDetails = {
      type: "about:blank",
      title: STATUS_CODES[500] ?? "Internal Server Error",
      status: 500,
      instance: request.originalUrl,
      requestId,
    };
    response.status(500).type(PROBLEM_CONTENT_TYPE).json(problem);
  }
}
