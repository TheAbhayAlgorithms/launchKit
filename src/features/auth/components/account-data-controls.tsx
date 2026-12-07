"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteAccountAction } from "../account-actions";

export function AccountDataControls({ userEmail }: { userEmail: string }) {
  const [confirmEmail, setConfirmEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await deleteAccountAction({ confirmEmail });
    setBusy(false);
    if (res && !res.ok) {
      setError(res.error ?? "Unable to delete account.");
    }
  }

  return (
    <div className="space-y-6">
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Export personal data</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Download a JSON export of your profile, organization memberships, and
          notifications.
        </p>
        <div className="mt-4">
          <a href="/api/account/export">
            <Button type="button" variant="outline">
              Download data export (JSON)
            </Button>
          </a>
        </div>
      </section>

      <section className="border-destructive/40 bg-card rounded-lg border p-6">
        <h2 className="text-destructive text-lg font-semibold">
          Delete account
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Type <code className="font-mono">{userEmail}</code> to permanently
          delete your account. You must transfer or delete any organization
          where you are the sole owner first.
        </p>

        {error ? (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/10 text-destructive mt-3 rounded-md border px-3 py-2 text-sm"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={onDeleteAccount} className="mt-4 max-w-md space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="confirm-delete-email">Confirm email</Label>
            <Input
              id="confirm-delete-email"
              type="email"
              required
              placeholder={userEmail}
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
            />
          </div>
          <Button type="submit" variant="destructive" disabled={busy}>
            {busy ? "Deleting account..." : "Delete my account"}
          </Button>
        </form>
      </section>
    </div>
  );
}
