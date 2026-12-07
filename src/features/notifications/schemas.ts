import { z } from "zod";

export const markReadSchema = z.object({
  notificationId: z.string().uuid(),
});

export const updateNotificationPreferencesSchema = z.object({
  billingAlerts: z.boolean(),
  securityAlerts: z.boolean(),
  teamInvites: z.boolean(),
  productUpdates: z.boolean(),
});
