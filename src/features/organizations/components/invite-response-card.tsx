"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { respondToInvitationAction } from "../actions";

export function InviteResponseCard({
  invitationId,
  organizationName,
  role,
}: {
  invitationId: string;
  organizationName: string;
  role: string;
}) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function respond(decision: "accept" | "decline") {
    setError(null);
    setBusy(true);
    const res = await respondToInvitationAction(invitationId, decision);
    setBusy(false);

    if (!res.ok) {
      setError(res.error ?? "Unable to process invitation.");
      return;
    }

    if (decision === "accept" && res.data?.orgSlug) {
      router.push(`/app/${res.data.orgSlug}`);
    } else {
      router.push("/app");
    }
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {error}
        </div>
      ) : null}

      <p className="text-muted-foreground text-sm">
        You have been invited to join{" "}
        <strong className="text-foreground">{organizationName}</strong> as{" "}
        <strong className="text-foreground">{role}</strong>.
      </p>

      <div className="flex gap-3">
        <Button
          type="button"
          className="flex-1"
          disabled={busy}
          onClick={() => respond("accept")}
        >
          Accept invitation
        </Button>
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          disabled={busy}
          onClick={() => respond("decline")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
}
