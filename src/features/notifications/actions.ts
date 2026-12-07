"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { markReadSchema, updateNotificationPreferencesSchema } from "./schemas";

export async function markNotificationReadAction(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = markReadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid notification ID." };
  }

  const { user } = await requireVerifiedUser();
  const db = getDb();

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, parsed.data.notificationId),
        eq(notifications.userId, user.id)
      )
    );

  revalidatePath("/app/account/notifications");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<{
  ok: boolean;
}> {
  const { user } = await requireVerifiedUser();
  const db = getDb();

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(eq(notifications.userId, user.id), isNull(notifications.readAt))
    );

  revalidatePath("/app/account/notifications");
  return { ok: true };
}

export async function updateNotificationPreferencesAction(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = updateNotificationPreferencesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid notification preferences." };
  }

  const { user } = await requireVerifiedUser();
  const db = getDb();

  await db
    .insert(notificationPreferences)
    .values({
      userId: user.id,
      ...parsed.data,
    })
    .onConflictDoUpdate({
      target: notificationPreferences.userId,
      set: {
        ...parsed.data,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/app/account/notifications");
  return { ok: true };
}
