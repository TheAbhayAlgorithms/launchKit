import Link from "next/link";
import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { getInvitationDetails } from "@/features/organizations/queries";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { InviteResponseCard } from "@/features/organizations/components/invite-response-card";
import { Button } from "@/components/ui/button";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const invitation = await getInvitationDetails(id);

  if (!invitation) {
    return (
      <AuthShell
        title="Invitation not found"
        description="This invitation link is invalid or no longer exists."
      >
        <Link href="/app" className="block">
          <Button type="button" variant="outline" className="w-full">
            Go to app
          </Button>
        </Link>
      </AuthShell>
    );
  }

  if (invitation.status !== "pending" || invitation.expiresAt <= new Date()) {
    return (
      <AuthShell
        title="Invitation unavailable"
        description={`This invitation is ${invitation.status === "pending" ? "expired" : invitation.status}.`}
      >
        <Link href="/app" className="block">
          <Button type="button" variant="outline" className="w-full">
            Go to app
          </Button>
        </Link>
      </AuthShell>
    );
  }

  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user) {
    return (
      <AuthShell
        title={`Join ${invitation.organizationName}`}
        description="Sign in with your invited email address to accept."
      >
        <Link
          href={`/sign-in?redirect=${encodeURIComponent(`/invite/${id}`)}`}
          className="block"
        >
          <Button type="button" className="w-full">
            Sign in to continue
          </Button>
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={`Join ${invitation.organizationName}`}
      description={`Invited email: ${invitation.email}`}
    >
      <InviteResponseCard
        invitationId={invitation.id}
        organizationName={invitation.organizationName}
        role={invitation.role}
      />
    </AuthShell>
  );
}
