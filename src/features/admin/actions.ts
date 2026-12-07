"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { grantEntitlementOverride } from "@/features/billing/overrides";
import { replayWebhookEvent } from "@/features/billing/webhooks";
import { requirePlatformAdmin } from "@/lib/admin-guards";
import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { getBillingProvider } from "@/lib/billing";
import {
  adminOverrideSchema,
  banUserSchema,
  replayWebhookSchema,
  revokeUserSessionsSchema,
  startImpersonationSchema,
  unbanUserSchema,
} from "./schemas";

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

const IMPERSONATION_LIMIT_MS = 60 * 60 * 1000; // 1 hour

export async function banUserAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = banUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid ban request.",
    };
  }

  if (parsed.data.userId === adminSession.user.id) {
    return { ok: false, error: "You cannot ban your own admin account." };
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ banned: true, banReason: parsed.data.reason })
      .where(eq(users.id, parsed.data.userId));

    await tx.delete(sessions).where(eq(sessions.userId, parsed.data.userId));
  });

  await writeAudit({
    actorId: adminSession.user.id,
    action: "admin.user_banned",
    targetType: "user",
    targetId: parsed.data.userId,
    metadata: { reason: parsed.data.reason },
  });

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function unbanUserAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = unbanUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid user ID." };
  }

  const db = getDb();
  await db
    .update(users)
    .set({ banned: false, banReason: null, banExpires: null })
    .where(eq(users.id, parsed.data.userId));

  await writeAudit({
    actorId: adminSession.user.id,
    action: "admin.user_unbanned",
    targetType: "user",
    targetId: parsed.data.userId,
  });

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function revokeUserSessionsAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = revokeUserSessionsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid user ID." };
  }

  const db = getDb();
  await db.delete(sessions).where(eq(sessions.userId, parsed.data.userId));

  await writeAudit({
    actorId: adminSession.user.id,
    action: "admin.user_sessions_revoked",
    targetType: "user",
    targetId: parsed.data.userId,
  });

  revalidatePath("/admin/users");
  return { ok: true };
}

export async function replayWebhookAdminAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = replayWebhookSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid webhook event ID." };
  }

  const result = await replayWebhookEvent(
    parsed.data.webhookEventId,
    getBillingProvider()
  );

  await writeAudit({
    actorId: adminSession.user.id,
    action: "admin.webhook_replayed",
    targetType: "webhook_event",
    targetId: parsed.data.webhookEventId,
    metadata: { status: result.status },
  });

  revalidatePath("/admin/billing");
  return result.status === "failed"
    ? { ok: false, error: result.error ?? "Webhook replay failed." }
    : { ok: true };
}

export async function grantEntitlementOverrideAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = adminOverrideSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid override input.",
    };
  }

  let typedValue: boolean | number | string = parsed.data.value;
  if (parsed.data.value === "true") {
    typedValue = true;
  } else if (parsed.data.value === "false") {
    typedValue = false;
  } else if (
    parsed.data.value !== "unlimited" &&
    !Number.isNaN(Number(parsed.data.value))
  ) {
    typedValue = Number(parsed.data.value);
  }

  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  await grantEntitlementOverride({
    organizationId: parsed.data.organizationId,
    featureOrLimitKey: parsed.data.featureOrLimitKey,
    value: typedValue,
    reason: parsed.data.reason,
    grantedByUserId: adminSession.user.id,
    expiresAt,
  });

  revalidatePath("/admin/organizations");
  return { ok: true };
}

export async function startImpersonationAction(
  input: unknown
): Promise<AdminActionResult> {
  const adminSession = await requirePlatformAdmin({ throwError: true });
  const parsed = startImpersonationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid impersonation input.",
    };
  }

  if (parsed.data.targetUserId === adminSession.user.id) {
    return { ok: false, error: "Cannot impersonate your own account." };
  }

  const db = getDb();
  const [targetUser] = await db
    .select({ id: users.id, role: users.role, email: users.email })
    .from(users)
    .where(eq(users.id, parsed.data.targetUserId))
    .limit(1);

  if (!targetUser) {
    return { ok: false, error: "Target user not found." };
  }

  if (targetUser.role === "admin") {
    return { ok: false, error: "Cannot impersonate another platform admin." };
  }

  const expiresAt = new Date(Date.now() + IMPERSONATION_LIMIT_MS);

  await db
    .update(sessions)
    .set({
      userId: targetUser.id,
      impersonatedBy: adminSession.user.id,
      activeOrganizationId: null,
      expiresAt,
    })
    .where(eq(sessions.id, adminSession.session.id));

  await writeAudit({
    actorId: adminSession.user.id,
    action: "admin.impersonation_started",
    targetType: "user",
    targetId: targetUser.id,
    metadata: {
      reason: parsed.data.reason,
      expiresAt: expiresAt.toISOString(),
    },
  });

  redirect("/app");
}

export async function stopImpersonationAction(): Promise<void> {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });

  const impersonatedBy = session?.session?.impersonatedBy;
  if (!session?.session || !impersonatedBy) {
    redirect("/app");
  }

  const db = getDb();
  await db
    .update(sessions)
    .set({
      userId: impersonatedBy,
      impersonatedBy: null,
      activeOrganizationId: null,
    })
    .where(eq(sessions.id, session.session.id));

  await writeAudit({
    actorId: impersonatedBy,
    action: "admin.impersonation_stopped",
    targetType: "user",
    targetId: session.user.id,
  });

  redirect("/admin/users");
}
