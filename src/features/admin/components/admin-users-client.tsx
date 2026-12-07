"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  banUserAction,
  revokeUserSessionsAction,
  startImpersonationAction,
  unbanUserAction,
} from "../actions";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  banReason: string | null;
  twoFactorEnabled: boolean;
}

export function AdminUsersClient({
  users,
  initialQuery,
}: {
  users: AdminUserRow[];
  initialQuery: string;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);
  const [reason, setReason] = React.useState("Support investigation");
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(
      query.trim()
        ? `/admin/users?q=${encodeURIComponent(query.trim())}`
        : "/admin/users"
    );
  }

  async function onBanToggle(u: AdminUserRow) {
    setError(null);
    setStatus(null);
    const res = u.banned
      ? await unbanUserAction({ userId: u.id })
      : await banUserAction({ userId: u.id, reason });

    if (!res.ok) {
      setError(res.error ?? "Action failed.");
      return;
    }
    setStatus(u.banned ? `Unbanned ${u.email}` : `Banned ${u.email}`);
    router.refresh();
  }

  async function onRevokeSessions(u: AdminUserRow) {
    setError(null);
    setStatus(null);
    const res = await revokeUserSessionsAction({ userId: u.id });
    if (!res.ok) {
      setError(res.error ?? "Failed to revoke sessions.");
      return;
    }
    setStatus(`Revoked all sessions for ${u.email}`);
  }

  async function onImpersonate(u: AdminUserRow) {
    setError(null);
    const res = await startImpersonationAction({
      targetUserId: u.id,
      reason,
    });
    if (res && !res.ok) {
      setError(res.error ?? "Failed to start impersonation.");
    }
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

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <form onSubmit={onSearch} className="flex gap-2">
          <Input
            aria-label="Search users"
            placeholder="Search by email or name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>

        <Input
          aria-label="Audit reason for ban or impersonation"
          placeholder="Audit reason (for ban/impersonate)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </div>

      <ul className="divide-border border-border bg-card divide-y rounded-lg border">
        {users.length === 0 ? (
          <li className="text-muted-foreground p-6 text-center text-sm">
            No users matched your search.
          </li>
        ) : (
          users.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
            >
              <div>
                <p className="font-medium">
                  {u.name} ({u.email}){" "}
                  {u.role === "admin" ? (
                    <span className="bg-primary text-primary-foreground rounded px-1.5 py-0.5 text-[10px]">
                      admin
                    </span>
                  ) : null}
                  {u.banned ? (
                    <span className="bg-destructive text-destructive-foreground ml-1 rounded px-1.5 py-0.5 text-[10px]">
                      banned
                    </span>
                  ) : null}
                </p>
                <p className="text-muted-foreground text-xs">
                  2FA: {u.twoFactorEnabled ? "enabled" : "off"}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRevokeSessions(u)}
                >
                  Revoke sessions
                </Button>
                {u.role !== "admin" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onImpersonate(u)}
                    >
                      Impersonate
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={u.banned ? "default" : "destructive"}
                      onClick={() => onBanToggle(u)}
                    >
                      {u.banned ? "Unban" : "Ban"}
                    </Button>
                  </>
                ) : null}
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
