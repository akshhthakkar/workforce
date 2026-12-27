import type { HttpException } from "@nestjs/common";
import { STATUS_CODES } from "node:http";
import { type ProblemDetails } from "@workforce/types";

/** The object shape Nest's built-in exceptions pass to getResponse(). */
interface NestExceptionPayload {
  message?: string | string[];
  code?: string;
  error?: string;
  statusCode?: number;
}

function isPayload(value: string | object): value is NestExceptionPayload {
  return typeof value === "object" && value !== null;
}

/**
 * Maps a Nest HttpException onto the RFC 7807 problem-details contract.
 * Kept as a pure function so the mapping is unit-testable without HTTP
 * plumbing. Unknown (non-HttpException) errors are handled by the filter
 * itself and never reach here.
 */
export function problemFromException(
  exception: HttpException,
  instance: string,
  requestId: string,
): ProblemDetails {
  const status = exception.getStatus();
  const response = exception.getResponse();

  const problem: ProblemDetails = {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "Error",
    status,
    instance,
    requestId,
  };

  if (typeof response === "string") {
    problem.detail = response;
    return problem;
  }

  if (isPayload(response)) {
    if (typeof response.message === "string") {
      problem.detail = response.message;
    } else if (Array.isArray(response.message) && response.message.length > 0) {
      problem.detail = response.message.join("; ");
    }
    if (typeof response.code === "string" && response.code.length > 0) {
      problem.code = response.code;
    }
  }

  return problem;
}
