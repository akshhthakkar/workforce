import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { QUEUE_PORT, type QueuePort } from "../../queue/queue.service";
import { EMAIL_ADAPTER, type EmailAdapterPort } from "./email-adapter";
import {
  NOTIFICATION_CODES,
  NOTIFICATION_EVENT_TYPES,
  NOTIFICATION_SUBJECTS,
  SHIFT_REMINDER_LEAD_MS,
  SHIFT_REMINDER_TASK_TYPE,
  formatNotificationBody,
  notificationProblem,
  type NotificationEventType,
  type NotificationPayload,
} from "./notification-core";

/** Outcome of one notification attempt — observable without log noise. */
export interface NotificationDelivery {
  emailSent: boolean;
  reason: "EMAIL_DISABLED" | "NO_EMAIL_ADDRESS" | "PROVIDER_UNCONFIGURED" | null;
}

/** One upsert input row of the preference matrix (validated in the service). */
export interface PreferenceInput {
  eventType: string;
  emailEnabled: boolean;
  pushEnabled: boolean;
}

/** One rendered row: a known event type with its channel flags. */
export interface PreferenceView {
  eventType: NotificationEventType;
  emailEnabled: boolean;
  pushEnabled: boolean;
}

export interface PreferencesResponse {
  items: PreferenceView[];
}

/**
 * Notifications (Stage 4, plan v2). Delivery is gated by the per-user
 * preference matrix in `notification_preferences`: no row means the schema
 * defaults (both channels on). The email provider sits behind EMAIL_ADAPTER
 * (ADR 0005) — without BREVO_API_KEY the adapter log-and-skips, so the
 * platform runs at zero cost. Reminders are scheduled through the queue
 * outbox: rows in `scheduled_tasks`, the handler registered at boot,
 * delivery claim-then-execute (AGENTS.md invariant #8).
 */
@Injectable()
export class NotificationService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    @Inject(EMAIL_ADAPTER) private readonly email: EmailAdapterPort,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
  ) {}

  /**
   * Sends one notification through the enabled channels. Email is the only
   * wired channel in Stage 4; push arrives with a later stage.
   */
  async sendNotification(
    userId: number,
    eventType: NotificationEventType,
    payload: NotificationPayload,
  ): Promise<NotificationDelivery> {
    const preference = await this.prisma.notificationPreference.findUnique({
      where: { userId_eventType: { userId, eventType } },
      select: { emailEnabled: true },
    });
    // No row = the schema defaults: every channel on.
    if ((preference?.emailEnabled ?? true) === false) {
      return { emailSent: false, reason: "EMAIL_DISABLED" };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (user === null || user.email === null) {
      return { emailSent: false, reason: "NO_EMAIL_ADDRESS" };
    }

    await this.email.sendEmail({
      to: user.email,
      subject: NOTIFICATION_SUBJECTS[eventType],
      body: formatNotificationBody(payload),
    });
    // The adapter resolves on log-and-skip too; isConfigured tells the truth.
    return this.email.isConfigured()
      ? { emailSent: true, reason: null }
      : { emailSent: false, reason: "PROVIDER_UNCONFIGURED" };
  }

  /**
   * Schedules the day-before reminder through the outbox. Idempotent per
   * booking: re-enqueue refreshes the row's schedule instead of duplicating.
   */
  async enqueueShiftReminder(bookingId: number, shiftStart: Date): Promise<void> {
    await this.queue.enqueue({
      taskType: SHIFT_REMINDER_TASK_TYPE,
      refId: String(bookingId),
      payload: { bookingId },
      runAfter: new Date(shiftStart.getTime() - SHIFT_REMINDER_LEAD_MS),
    });
  }

  /**
   * Queue handler for "shift.reminder": re-checks the booking at fire time —
   * a cancellation, a completed shift or a missing row means no reminder is
   * sent, so workers never see stale alerts.
   */
  async runShiftReminder(bookingId: number): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        shift: { include: { job: { select: { title: true, venueName: true, venueArea: true } } } },
      },
    });
    if (booking === null || booking.status !== "CONFIRMED" || booking.shiftStart <= new Date()) {
      return;
    }
    await this.sendNotification(booking.workerUserId, "SHIFT_REMINDER", {
      jobTitle: booking.shift.job.title,
      venue: `${booking.shift.job.venueName}, ${booking.shift.job.venueArea}`,
      startsAt: booking.shiftStart.toISOString(),
      endsAt: booking.shiftEnd.toISOString(),
    });
  }

  /** The worker's full matrix: every event type, defaults where unset. */
  async listPreferences(userId: number): Promise<PreferencesResponse> {
    const rows = await this.prisma.notificationPreference.findMany({
      where: { userId },
      select: { eventType: true, emailEnabled: true, pushEnabled: true },
    });
    const byType = new Map(rows.map((row) => [row.eventType, row]));
    return {
      items: NOTIFICATION_EVENT_TYPES.map((eventType) => {
        const row = byType.get(eventType);
        return {
          eventType,
          emailEnabled: row?.emailEnabled ?? true,
          pushEnabled: row?.pushEnabled ?? true,
        };
      }),
    };
  }

  /** Upserts matrix rows; unknown or duplicate event types fail as clean 400s. */
  async upsertPreferences(userId: number, items: PreferenceInput[]): Promise<PreferencesResponse> {
    const seen = new Set<string>();
    for (const item of items) {
      if (!isNotificationEventType(item.eventType)) {
        throw notificationProblem(
          400,
          NOTIFICATION_CODES.INVALID_EVENT_TYPE,
          `"${item.eventType}" is not a notification event type`,
        );
      }
      if (seen.has(item.eventType)) {
        throw notificationProblem(
          400,
          NOTIFICATION_CODES.INVALID_EVENT_TYPE,
          `"${item.eventType}" appears more than once`,
        );
      }
      seen.add(item.eventType);
    }

    if (items.length > 0) {
      await this.prisma.$transaction(
        items.map((item) =>
          this.prisma.notificationPreference.upsert({
            where: { userId_eventType: { userId, eventType: item.eventType } },
            create: {
              userId,
              eventType: item.eventType,
              emailEnabled: item.emailEnabled,
              pushEnabled: item.pushEnabled,
            },
            update: {
              emailEnabled: item.emailEnabled,
              pushEnabled: item.pushEnabled,
            },
          }),
        ),
      );
    }
    return this.listPreferences(userId);
  }
}

function isNotificationEventType(value: string): value is NotificationEventType {
  return (NOTIFICATION_EVENT_TYPES as readonly string[]).includes(value);
}
