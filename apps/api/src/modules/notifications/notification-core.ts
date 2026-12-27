import { HttpException } from "@nestjs/common";

/**
 * The notification event matrix (plan v2, Stage 4): the event types a user
 * can switch per channel, stored in `notification_preferences`.
 */
export const NOTIFICATION_EVENT_TYPES = [
  "JOB_MATCH",
  "APPLICATION_DECISION",
  "SHIFT_REMINDER",
  "SHIFT_CHANGE",
  "CANCELLATION",
  "PAYOUT",
] as const;

export type NotificationEventType = (typeof NOTIFICATION_EVENT_TYPES)[number];

/** Queue task type for the day-before shift reminder. */
export const SHIFT_REMINDER_TASK_TYPE = "shift.reminder";

/** Day-before reminder: the task fires 24h before the shift starts. */
export const SHIFT_REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;

export const NOTIFICATION_CODES = {
  INVALID_EVENT_TYPE: "INVALID_EVENT_TYPE",
} as const;

export function notificationProblem(
  status: 400 | 403 | 404,
  code: string,
  message: string,
): HttpException {
  return new HttpException({ code, message }, status);
}

/** Fixed subjects per event type — no personal data in subjects (invariant #6). */
export const NOTIFICATION_SUBJECTS: Record<NotificationEventType, string> = {
  JOB_MATCH: "A new job matches your work area",
  APPLICATION_DECISION: "Update on your application",
  SHIFT_REMINDER: "Reminder: your shift starts in 24 hours",
  SHIFT_CHANGE: "A shift you booked has changed",
  CANCELLATION: "A shift you booked was cancelled",
  PAYOUT: "Your payout is on the way",
};

/** What a notification carries: JSON-safe scalars, never documents or secrets. */
export type NotificationPayload = Record<string, string | number | null>;

/** camelCase key → readable body label ("jobTitle" → "job title"). */
export function humanizeKey(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

/** Formats a payload as plain-text body lines, one per key. */
export function formatNotificationBody(payload: NotificationPayload): string {
  return Object.entries(payload)
    .map(([key, value]) => `${humanizeKey(key)}: ${value === null ? "-" : String(value)}`)
    .join("\n");
}
