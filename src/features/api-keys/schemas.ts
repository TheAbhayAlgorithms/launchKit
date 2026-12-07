import { z } from "zod";

export const API_KEY_SCOPES = ["projects:read", "projects:write"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const createApiKeySchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().trim().min(2, "Key name is required").max(80),
  scopes: z.array(z.enum(API_KEY_SCOPES)).min(1, "Select at least one scope"),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

export const apiKeyIdSchema = z.object({
  organizationId: z.string().uuid(),
  apiKeyId: z.string().uuid(),
});

export const createWebhookSchema = z.object({
  organizationId: z.string().uuid(),
  url: z.string().trim().url("Enter a valid HTTPS URL"),
  events: z
    .array(
      z.enum(["*", "project.created", "project.updated", "project.deleted"])
    )
    .min(1),
});

export const deleteWebhookSchema = z.object({
  organizationId: z.string().uuid(),
  webhookId: z.string().uuid(),
});
