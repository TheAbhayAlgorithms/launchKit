"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  deleteOrganizationAction,
  transferOwnershipAction,
  updateOrganizationAction,
} from "../actions";

interface MemberOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface OrgSettingsProps {
  organizationId: string;
  initialName: string;
  initialSlug: string;
  canUpdate: boolean;
  isOwner: boolean;
  otherMembers: MemberOption[];
}

export function OrgSettings({
  organizationId,
  initialName,
  initialSlug,
  canUpdate,
  isOwner,
  otherMembers,
}: OrgSettingsProps) {
  const router = useRouter();
  const [name, setName] = React.useState(initialName);
  const [slug, setSlug] = React.useState(initialSlug);
  const [transferTarget, setTransferTarget] = React.useState(
    otherMembers[0]?.id ?? ""
  );
  const [confirmSlug, setConfirmSlug] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);

  async function onUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const res = await updateOrganizationAction({ organizationId, name, slug });
    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to update organization.");
      return;
    }
    setStatus("Organization updated.");
    if (res.data.slug !== initialSlug) {
      router.push(`/app/${res.data.slug}/settings`);
    } else {
      router.refresh();
    }
  }

  async function onTransfer() {
    setError(null);
    setStatus(null);
    const res = await transferOwnershipAction({
      organizationId,
      targetMemberId: transferTarget,
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to transfer ownership.");
      return;
    }
    setStatus("Ownership transferred.");
    router.refresh();
  }

  async function onDelete(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await deleteOrganizationAction({ organizationId, confirmSlug });
    if (res && !res.ok) {
      setError(res.error ?? "Failed to delete organization.");
    }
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

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">General</h2>
        <form onSubmit={onUpdate} className="mt-4 max-w-md space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="settings-org-name">Organization name</Label>
            <Input
              id="settings-org-name"
              disabled={!canUpdate}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-org-slug">Slug</Label>
            <Input
              id="settings-org-slug"
              disabled={!canUpdate}
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
          </div>
          {canUpdate ? <Button type="submit">Save changes</Button> : null}
        </form>
      </section>

      {isOwner ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-lg font-semibold">Transfer ownership</h2>
          {otherMembers.length === 0 ? (
            <p className="text-muted-foreground mt-2 text-sm">
              Invite at least one other member before transferring ownership.
            </p>
          ) : (
            <div className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="transfer-member">New owner</Label>
                <select
                  id="transfer-member"
                  value={transferTarget}
                  onChange={(e) => setTransferTarget(e.target.value)}
                  className="border-input bg-background flex h-10 w-full rounded-md border px-3 text-sm"
                >
                  {otherMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
              </div>
              <Button type="button" variant="outline" onClick={onTransfer}>
                Transfer
              </Button>
            </div>
          )}
        </section>
      ) : null}

      {isOwner ? (
        <section className="border-destructive/40 bg-card rounded-lg border p-6">
          <h2 className="text-destructive text-lg font-semibold">
            Danger zone
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Type <code className="font-mono">{initialSlug}</code> to permanently
            delete this organization.
          </p>
          <form onSubmit={onDelete} className="mt-4 max-w-md space-y-3">
            <Input
              aria-label="Confirm organization slug"
              placeholder={initialSlug}
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
            />
            <Button type="submit" variant="destructive">
              Delete organization
            </Button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
