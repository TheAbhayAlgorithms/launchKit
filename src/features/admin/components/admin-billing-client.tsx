"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { replayWebhookAdminAction } from "../actions";

interface WebhookRow {
  id: string;
  providerEventId: string;
  eventType: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

export function AdminWebhookReplayList({ events }: { events: WebhookRow[] }) {
  const router = useRouter();
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function onReplay(id: string) {
    setError(null);
    setStatus(null);
    const res = await replayWebhookAdminAction({ webhookEventId: id });
    if (!res.ok) {
      setError(res.error ?? "Replay failed.");
      return;
    }
    setStatus("Webhook event replayed.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {error}
        </div>
      ) : null}
      {status ? (
        <div
          role="status"
          className="border-border bg-muted rounded-md border px-4 py-3 text-sm"
        >
          {status}
        </div>
      ) : null}

      <ul className="divide-border border-border bg-card divide-y rounded-lg border">
        {events.length === 0 ? (
          <li className="text-muted-foreground p-6 text-center text-sm">
            No webhook events recorded yet.
          </li>
        ) : (
          events.map((ev) => (
            <li
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
            >
              <div>
                <p className="font-mono text-xs font-medium">
                  {ev.eventType} ({ev.providerEventId})
                </p>
                <p className="text-muted-foreground text-xs">
                  Status: {ev.status} ·{" "}
                  {new Date(ev.createdAt).toLocaleString()}
                  {ev.errorMessage ? ` · ${ev.errorMessage}` : ""}
                </p>
              </div>
              {ev.status === "failed" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onReplay(ev.id)}
                >
                  Replay
                </Button>
              ) : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
