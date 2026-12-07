import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getUserNotificationCenter } from "@/features/notifications/queries";
import { NotificationCenter } from "@/features/notifications/components/notification-center";

export default async function NotificationSettingsPage() {
  const { items, preferences } = await getUserNotificationCenter();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="border-border mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Notifications
          </h1>
          <p className="text-muted-foreground text-sm">
            In-app notification center and delivery preferences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app">
            <Button type="button" variant="outline" size="sm">
              Back to app
            </Button>
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <NotificationCenter
        items={items.map((n) => ({
          id: n.id,
          type: n.type,
          title: n.title,
          body: n.body,
          readAt: n.readAt ? n.readAt.toISOString() : null,
          createdAt: n.createdAt.toISOString(),
        }))}
        initialPreferences={{
          billingAlerts: preferences.billingAlerts,
          securityAlerts: preferences.securityAlerts,
          teamInvites: preferences.teamInvites,
          productUpdates: preferences.productUpdates,
        }}
      />
    </main>
  );
}
