import { HttpException } from "@nestjs/common";
import { randomInt } from "node:crypto";

export const ATTENDANCE_CODES = {
  BOOKING_NOT_FOUND: "BOOKING_NOT_FOUND",
  WRONG_CODE: "WRONG_CODE",
  NOT_CHECKED_IN: "NOT_CHECKED_IN",
  ALREADY_COMPLETED: "ALREADY_COMPLETED",
  NOT_YOURS: "NOT_YOURS",
} as const;

export function attendanceProblem(status: 400 | 403 | 404 | 409, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/** Per-shift code generation: 6 digits, no leading zeros for readability. */
export function generateCheckInCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

/** Grace period after shift end before employer silence flags review. */
export const AUTO_REVIEW_GRACE_MS = 6 * 60 * 60 * 1000;

export const AUTO_REVIEW_TASK_TYPE = "attendance.auto_review";

/** A six-digit code is guessable without a cap on attempts. */
export const CHECK_IN_ATTEMPT_LIMIT = 10;
export const CHECK_IN_ATTEMPT_WINDOW_SECONDS = 15 * 60;
