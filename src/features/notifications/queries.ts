import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { requireVerifiedUser } from "@/lib/auth-guards";

/**
 * Lists the current user's in-app notifications and preferences.
 */
export async function getUserNotificationCenter() {
  const { user } = await requireVerifiedUser();
  const db = getDb();

  const [items, [prefs]] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30),
    db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, user.id))
      .limit(1),
  ]);

  return {
    items,
    preferences: prefs ?? {
      userId: user.id,
      billingAlerts: true,
      securityAlerts: true,
      teamInvites: true,
      productUpdates: false,
    },
  };
}
