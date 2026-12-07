import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  members,
  notificationPreferences,
  notifications,
  organizations,
  users,
} from "@/db/schema";
import { getAuth } from "@/lib/auth";
import { headers } from "next/headers";

/**
 * GDPR-style self-service JSON data export for the authenticated user.
 * Never exports password hashes, 2FA secrets, or session tokens.
 */
export async function GET() {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user || !session.user.emailVerified) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const userId = session.user.id;

  const [[profile], memberships, userNotifications, [prefs]] =
    await Promise.all([
      db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          emailVerified: users.emailVerified,
          twoFactorEnabled: users.twoFactorEnabled,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      db
        .select({
          organizationId: organizations.id,
          organizationName: organizations.name,
          organizationSlug: organizations.slug,
          role: members.role,
          joinedAt: members.createdAt,
        })
        .from(members)
        .innerJoin(organizations, eq(members.organizationId, organizations.id))
        .where(eq(members.userId, userId)),
      db
        .select({
          id: notifications.id,
          type: notifications.type,
          title: notifications.title,
          body: notifications.body,
          readAt: notifications.readAt,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(eq(notifications.userId, userId)),
      db
        .select({
          billingAlerts: notificationPreferences.billingAlerts,
          securityAlerts: notificationPreferences.securityAlerts,
          teamInvites: notificationPreferences.teamInvites,
          productUpdates: notificationPreferences.productUpdates,
        })
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1),
    ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    memberships,
    notifications: userNotifications,
    notificationPreferences: prefs ?? null,
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="launchkit-account-export.json"',
    },
  });
}
