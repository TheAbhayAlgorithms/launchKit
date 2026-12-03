"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  changeMemberRoleAction,
  inviteMemberAction,
  removeMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
} from "../actions";
import type { OrgRole } from "../permissions";

interface MemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
}

interface InvitationItem {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

interface TeamManagementProps {
  organizationId: string;
  currentUserId: string;
  currentUserRole: OrgRole;
  canInvite: boolean;
  canUpdateRole: boolean;
  canRemove: boolean;
  members: MemberItem[];
  invitations: InvitationItem[];
}

export function TeamManagement({
  organizationId,
  currentUserId,
  currentUserRole,
  canInvite,
  canUpdateRole,
  canRemove,
  members,
  invitations,
}: TeamManagementProps) {
  const router = useRouter();
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"admin" | "member">(
    "member"
  );
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onInvite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setBusy(true);
    const res = await inviteMemberAction({
      organizationId,
      email: inviteEmail,
      role: inviteRole,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Failed to send invitation.");
      return;
    }
    setInviteEmail("");
    setStatus("Invitation sent.");
    router.refresh();
  }

  async function onRoleChange(memberId: string, role: OrgRole) {
    setError(null);
    setStatus(null);
    const res = await changeMemberRoleAction({
      organizationId,
      memberId,
      role,
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to update role.");
      return;
    }
    setStatus("Member role updated.");
    router.refresh();
  }

  async function onRemoveMember(memberId: string) {
    setError(null);
    setStatus(null);
    const res = await removeMemberAction({ organizationId, memberId });
    if (!res.ok) {
      setError(res.error ?? "Failed to remove member.");
      return;
    }
    setStatus("Member removed.");
    router.refresh();
  }

  async function onResend(invitationId: string) {
    setError(null);
    const res = await resendInvitationAction({ organizationId, invitationId });
    if (!res.ok) {
      setError(res.error ?? "Failed to resend invitation.");
      return;
    }
    setStatus("Invitation resent.");
    router.refresh();
  }

  async function onRevoke(invitationId: string) {
    setError(null);
    const res = await revokeInvitationAction({ organizationId, invitationId });
    if (!res.ok) {
      setError(res.error ?? "Failed to revoke invitation.");
      return;
    }
    setStatus("Invitation revoked.");
    router.refresh();
  }

  return (
    <div className="space-y-8">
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
          className="border-border bg-muted text-foreground rounded-md border px-4 py-3 text-sm"
        >
          {status}
        </div>
      ) : null}

      {canInvite ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-lg font-semibold">Invite team member</h2>
          <form
            onSubmit={onInvite}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "admin" | "member")
                }
                className="border-input bg-background flex h-10 rounded-md border px-3 text-sm"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending..." : "Send invite"}
            </Button>
          </form>
        </section>
      ) : null}

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Members ({members.length})</h2>
        <ul className="divide-border mt-4 divide-y">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            const canModifyTarget =
              canUpdateRole &&
              !(currentUserRole === "admin" && m.role === "owner");
            const canRemoveTarget =
              isSelf ||
              (canRemove &&
                !(currentUserRole === "admin" && m.role === "owner"));

            return (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {m.name} {isSelf ? "(you)" : ""}
                  </p>
                  <p className="text-muted-foreground text-xs">{m.email}</p>
                </div>

                <div className="flex items-center gap-2">
                  {canModifyTarget ? (
                    <select
                      aria-label={`Role for ${m.email}`}
                      value={m.role}
                      onChange={(e) =>
                        onRoleChange(m.id, e.target.value as OrgRole)
                      }
                      className="border-input bg-background h-9 rounded-md border px-2 text-sm"
                    >
                      <option value="member">member</option>
                      <option value="admin">admin</option>
                      {currentUserRole === "owner" ? (
                        <option value="owner">owner</option>
                      ) : null}
                    </select>
                  ) : (
                    <span className="bg-muted rounded px-2 py-1 text-xs font-medium">
                      {m.role}
                    </span>
                  )}

                  {canRemoveTarget ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onRemoveMember(m.id)}
                    >
                      {isSelf ? "Leave" : "Remove"}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {canInvite ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-lg font-semibold">
            Pending invitations ({invitations.length})
          </h2>
          {invitations.length === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">
              No pending invitations.
            </p>
          ) : (
            <ul className="divide-border mt-4 divide-y">
              {invitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{inv.email}</p>
                    <p className="text-muted-foreground text-xs">
                      Role: {inv.role} · Expires{" "}
                      {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onResend(inv.id)}
                    >
                      Resend
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onRevoke(inv.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
