import { BadRequestException, Body, Controller, Get, Put } from "@nestjs/common";
import { z } from "zod";
import { CurrentIdentity, Roles } from "../identity/auth.decorators";
import type { AuthIdentity } from "../identity/auth.types";
import { NOTIFICATION_EVENT_TYPES } from "./notification-core";
import { NotificationService } from "./notification.service";
import type { PreferencesResponse } from "./notification.service";

function badRequest(message: string): BadRequestException {
  return new BadRequestException({
    message,
    error: "Bad Request",
    statusCode: 400,
  });
}

function requireWorker(identity: AuthIdentity): number {
  if (identity.appUser === null) {
    throw badRequest("complete your worker profile first");
  }
  return identity.appUser.id;
}

const preferenceItemSchema = z.object({
  eventType: z.enum(NOTIFICATION_EVENT_TYPES),
  emailEnabled: z.boolean(),
  pushEnabled: z.boolean(),
});

const updatePreferencesSchema = z
  .object({
    items: z
      .array(preferenceItemSchema)
      .min(1)
      .max(NOTIFICATION_EVENT_TYPES.length),
  })
  .refine(
    (input) => new Set(input.items.map((item) => item.eventType)).size === input.items.length,
    { message: "each event type may appear at most once" },
  );

/** The worker's notification matrix: read it, opt in or out per channel. */
@Roles("WORKER")
@Controller()
export class WorkerNotificationsController {
  constructor(private readonly notifications: NotificationService) {}

  @Get("notifications/preferences")
  async getPreferences(@CurrentIdentity() identity: AuthIdentity): Promise<PreferencesResponse> {
    return this.notifications.listPreferences(requireWorker(identity));
  }

  @Put("notifications/preferences")
  async updatePreferences(
    @CurrentIdentity() identity: AuthIdentity,
    @Body() body: unknown,
  ): Promise<PreferencesResponse> {
    const workerUserId = requireWorker(identity);
    const parsed = updatePreferencesSchema.safeParse(body);
    if (!parsed.success) {
      throw badRequest(parsed.error.issues.map((issue) => issue.message).join("; "));
    }
    return this.notifications.upsertPreferences(workerUserId, parsed.data.items);
  }
}
