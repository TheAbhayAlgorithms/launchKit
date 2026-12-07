"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  updateNotificationPreferencesAction,
} from "../actions";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

interface PreferencesState {
  billingAlerts: boolean;
  securityAlerts: boolean;
  teamInvites: boolean;
  productUpdates: boolean;
}

export function NotificationCenter({
  items,
  initialPreferences,
}: {
  items: NotificationItem[];
  initialPreferences: PreferencesState;
}) {
  const router = useRouter();
  const [prefs, setPrefs] = React.useState(initialPreferences);
  const [status, setStatus] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onMarkRead(notificationId: string) {
    await markNotificationReadAction({ notificationId });
    router.refresh();
  }

  async function onMarkAllRead() {
    await markAllNotificationsReadAction();
    router.refresh();
  }

  async function onSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setBusy(true);
    const res = await updateNotificationPreferencesAction(prefs);
    setBusy(false);
    if (res.ok) {
      setStatus("Notification preferences saved.");
      router.refresh();
    }
  }

  const unreadCount = items.filter((i) => !i.readAt).length;

  return (
    <div className="space-y-8">
      {status ? (
        <div
          role="status"
          className="border-border bg-muted text-foreground rounded-md border px-4 py-3 text-sm"
        >
          {status}
        </div>
      ) : null}

      <section className="border-border bg-card rounded-lg border p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ""}
          </h2>
          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onMarkAllRead}
            >
              Mark all as read
            </Button>
          ) : null}
        </div>

        {items.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">
            You have no notifications yet.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {items.map((n) => (
              <li
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p
                    className={
                      n.readAt ? "text-muted-foreground" : "font-medium"
                    }
                  >
                    {n.title}
                  </p>
                  <p className="text-muted-foreground text-xs">{n.body}</p>
                </div>
                {!n.readAt ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onMarkRead(n.id)}
                  >
                    Mark read
                  </Button>
                ) : (
                  <span className="text-muted-foreground text-xs">Read</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Notification preferences</h2>
        <form onSubmit={onSavePreferences} className="mt-4 space-y-3">
          {(
            [
              ["billingAlerts", "Billing & subscription alerts"],
              ["securityAlerts", "Security & sign-in alerts"],
              ["teamInvites", "Team invitations & membership changes"],
              ["productUpdates", "Product updates & changelog"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={prefs[key]}
                onChange={(e) =>
                  setPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                }
                className="border-input h-4 w-4 rounded"
              />
              <span>{label}</span>
            </label>
          ))}
          <div className="pt-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save preferences"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
