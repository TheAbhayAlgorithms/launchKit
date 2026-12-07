"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateAuditRetentionAction } from "../actions";

interface AuditLogItem {
  id: string;
  action: string;
  actorEmail: string | null;
  targetType: string;
  targetId: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export function AuditLogViewer({
  organizationId,
  orgSlug,
  items,
  total,
  page,
  totalPages,
  initialAction,
  initialRetentionDays,
  canUpdateRetention,
  canExportCsv,
}: {
  organizationId: string;
  orgSlug: string;
  items: AuditLogItem[];
  total: number;
  page: number;
  totalPages: number;
  initialAction: string;
  initialRetentionDays: number;
  canUpdateRetention: boolean;
  canExportCsv: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [actionFilter, setActionFilter] = React.useState(initialAction);
  const [retentionDays, setRetentionDays] = React.useState(
    String(initialRetentionDays)
  );
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function pushFilter(nextPage = 1) {
    const params = new URLSearchParams();
    if (actionFilter.trim()) params.set("action", actionFilter.trim());
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  async function onSaveRetention(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const res = await updateAuditRetentionAction({
      organizationId,
      auditRetentionDays: Number(retentionDays),
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to update retention.");
      return;
    }
    setStatus("Audit retention setting updated.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pushFilter(1);
          }}
          className="flex flex-1 gap-2"
        >
          <Input
            aria-label="Filter by action"
            placeholder="Filter by action (e.g. member., billing., api_key.)"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          />
          <Button type="submit" variant="outline" size="sm">
            Filter
          </Button>
        </form>

        {canExportCsv ? (
          <a href={`/app/${orgSlug}/audit-log/export`}>
            <Button type="button" variant="outline" size="sm">
              Export CSV
            </Button>
          </a>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled>
            CSV export (Pro+)
          </Button>
        )}
      </div>

      <section className="border-border bg-card rounded-lg border">
        {items.length === 0 ? (
          <p className="text-muted-foreground p-8 text-center text-sm">
            No audit log entries match your filter.
          </p>
        ) : (
          <ul className="divide-border divide-y">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
              >
                <div>
                  <p className="font-mono text-xs font-medium">{item.action}</p>
                  <p className="text-muted-foreground text-xs">
                    Actor: {item.actorEmail ?? "system"} · Target:{" "}
                    {item.targetType}
                    {item.targetId ? ` (${item.targetId})` : ""}
                    {item.ipAddress ? ` · IP: ${item.ipAddress}` : ""}
                  </p>
                </div>
                <span className="text-muted-foreground text-xs">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="border-border text-muted-foreground flex items-center justify-between border-t px-4 py-3 text-xs">
          <span>
            Page {page} of {totalPages} ({total} events)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => pushFilter(page - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => pushFilter(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>

      {canUpdateRetention ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-base font-semibold">Retention policy</h2>
          <form
            onSubmit={onSaveRetention}
            className="mt-3 flex max-w-sm items-end gap-3"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="retention-days">Retention (days)</Label>
              <Input
                id="retention-days"
                type="number"
                min={7}
                max={3650}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
              />
            </div>
            <Button type="submit" size="sm">
              Save retention
            </Button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
