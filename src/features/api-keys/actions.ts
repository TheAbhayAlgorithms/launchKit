"use server";

import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { apiKeys, outgoingWebhooks } from "@/db/schema";
import {
  requireFeature,
  EntitlementError,
} from "@/features/billing/entitlements";
import { writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/org-guards";
import { encryptSecret, generateApiKey } from "./crypto";
import {
  apiKeyIdSchema,
  createApiKeySchema,
  createWebhookSchema,
  deleteWebhookSchema,
  type ApiKeyScope,
} from "./schemas";
import { validateWebhookUrl } from "./ssrf";

export interface ApiKeyActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function createApiKeyAction(
  input: unknown
): Promise<ApiKeyActionResult<{ rawKey: string }>> {
  const parsed = createApiKeySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid API key input.",
    };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "api_keys:manage"
  );

  try {
    await requireFeature(ctx.organization.id, "apiKeys");
  } catch (err) {
    if (err instanceof EntitlementError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const { rawKey, prefix, keyHash } = generateApiKey();
  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const db = getDb();
  const [created] = await db
    .insert(apiKeys)
    .values({
      organizationId: ctx.organization.id,
      name: parsed.data.name,
      prefix,
      keyHash,
      scopes: parsed.data.scopes,
      expiresAt,
      createdBy: ctx.user.id,
    })
    .returning();

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "api_key.created",
    targetType: "api_key",
    targetId: created?.id ?? null,
    metadata: { name: parsed.data.name, prefix, scopes: parsed.data.scopes },
  });

  revalidatePath(`/app/${ctx.organization.slug}/api-keys`);
  return { ok: true, data: { rawKey } };
}

export async function rotateApiKeyAction(
  input: unknown
): Promise<ApiKeyActionResult<{ rawKey: string }>> {
  const parsed = apiKeyIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid API key ID." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "api_keys:manage"
  );
  const db = getDb();

  const [existing] = await db
    .select()
    .from(apiKeys)
    .where(
      and(
        eq(apiKeys.id, parsed.data.apiKeyId),
        eq(apiKeys.organizationId, ctx.organization.id)
      )
    )
    .limit(1);

  if (!existing) {
    return { ok: false, error: "API key not found." };
  }

  const { rawKey, prefix, keyHash } = generateApiKey();

  const created = await db.transaction(async (tx) => {
    await tx
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(eq(apiKeys.id, existing.id));

    const [nextKey] = await tx
      .insert(apiKeys)
      .values({
        organizationId: ctx.organization.id,
        name: existing.name,
        prefix,
        keyHash,
        scopes: existing.scopes as ApiKeyScope[],
        expiresAt: existing.expiresAt,
        createdBy: ctx.user.id,
      })
      .returning();

    return nextKey;
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "api_key.rotated",
    targetType: "api_key",
    targetId: created?.id ?? null,
    metadata: { previousKeyId: existing.id, newPrefix: prefix },
  });

  revalidatePath(`/app/${ctx.organization.slug}/api-keys`);
  return { ok: true, data: { rawKey } };
}

export async function revokeApiKeyAction(
  input: unknown
): Promise<ApiKeyActionResult> {
  const parsed = apiKeyIdSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid API key ID." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "api_keys:manage"
  );
  const db = getDb();

  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(apiKeys.id, parsed.data.apiKeyId),
        eq(apiKeys.organizationId, ctx.organization.id)
      )
    );

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "api_key.revoked",
    targetType: "api_key",
    targetId: parsed.data.apiKeyId,
  });

  revalidatePath(`/app/${ctx.organization.slug}/api-keys`);
  return { ok: true };
}

export async function createOutgoingWebhookAction(
  input: unknown
): Promise<ApiKeyActionResult<{ signingSecret: string }>> {
  const parsed = createWebhookSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid webhook input.",
    };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "api_keys:manage"
  );

  try {
    await requireFeature(ctx.organization.id, "outgoingWebhooks");
    await validateWebhookUrl(parsed.data.url);
  } catch (err) {
    if (err instanceof EntitlementError || err instanceof Error) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const signingSecret = `whsec_lk_${crypto.randomBytes(24).toString("hex")}`;
  const db = getDb();

  const [created] = await db
    .insert(outgoingWebhooks)
    .values({
      organizationId: ctx.organization.id,
      url: parsed.data.url,
      secretEncrypted: encryptSecret(signingSecret),
      events: parsed.data.events,
      enabled: true,
    })
    .returning();

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "outgoing_webhook.created",
    targetType: "outgoing_webhook",
    targetId: created?.id ?? null,
    metadata: { url: parsed.data.url, events: parsed.data.events },
  });

  revalidatePath(`/app/${ctx.organization.slug}/api-keys`);
  return { ok: true, data: { signingSecret } };
}

export async function deleteOutgoingWebhookAction(
  input: unknown
): Promise<ApiKeyActionResult> {
  const parsed = deleteWebhookSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid webhook ID." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "api_keys:manage"
  );
  const db = getDb();

  await db
    .delete(outgoingWebhooks)
    .where(
      and(
        eq(outgoingWebhooks.id, parsed.data.webhookId),
        eq(outgoingWebhooks.organizationId, ctx.organization.id)
      )
    );

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "outgoing_webhook.deleted",
    targetType: "outgoing_webhook",
    targetId: parsed.data.webhookId,
  });

  revalidatePath(`/app/${ctx.organization.slug}/api-keys`);
  return { ok: true };
}
