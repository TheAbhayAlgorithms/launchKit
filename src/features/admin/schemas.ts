import { z } from "zod";

export const banUserSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(3, "Ban reason is required").max(500),
});

export const unbanUserSchema = z.object({
  userId: z.string().uuid(),
});

export const revokeUserSessionsSchema = z.object({
  userId: z.string().uuid(),
});

export const replayWebhookSchema = z.object({
  webhookEventId: z.string().uuid(),
});

export const adminOverrideSchema = z.object({
  organizationId: z.string().uuid(),
  featureOrLimitKey: z.enum([
    "apiKeys",
    "outgoingWebhooks",
    "auditLogExport",
    "prioritySupport",
    "projects",
    "apiRequestsPerMonth",
    "maxSeats",
  ]),
  value: z.string().trim().min(1),
  reason: z.string().trim().min(3, "Reason is required").max(500),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const startImpersonationSchema = z.object({
  targetUserId: z.string().uuid(),
  reason: z.string().trim().min(5, "Impersonation reason is required").max(500),
});
