import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { apiKeys, outgoingWebhooks } from "@/db/schema";
import { requirePermission } from "@/lib/org-guards";

/**
 * Lists API key metadata (never raw secrets) for an organization.
 */
export async function listOrganizationApiKeys(organizationId: string) {
  await requirePermission(organizationId, "api_keys:read");
  const db = getDb();

  return db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      prefix: apiKeys.prefix,
      scopes: apiKeys.scopes,
      lastUsedAt: apiKeys.lastUsedAt,
      expiresAt: apiKeys.expiresAt,
      revokedAt: apiKeys.revokedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.organizationId, organizationId))
    .orderBy(desc(apiKeys.createdAt));
}

/**
 * Lists configured outgoing webhooks for an organization.
 */
export async function listOutgoingWebhooks(organizationId: string) {
  await requirePermission(organizationId, "api_keys:read");
  const db = getDb();

  return db
    .select({
      id: outgoingWebhooks.id,
      url: outgoingWebhooks.url,
      events: outgoingWebhooks.events,
      enabled: outgoingWebhooks.enabled,
      createdAt: outgoingWebhooks.createdAt,
    })
    .from(outgoingWebhooks)
    .where(eq(outgoingWebhooks.organizationId, organizationId))
    .orderBy(desc(outgoingWebhooks.createdAt));
}
