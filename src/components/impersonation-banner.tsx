import { Button } from "@/components/ui/button";
import { stopImpersonationAction } from "@/features/admin/actions";

export function ImpersonationBanner({
  userEmail,
  expiresAt,
}: {
  userEmail: string;
  expiresAt: string;
}) {
  return (
    <div
      role="status"
      className="text-foreground flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-medium"
    >
      <span>
        Impersonating <strong>{userEmail}</strong> (session expires at{" "}
        {new Date(expiresAt).toLocaleTimeString()})
      </span>
      <form action={stopImpersonationAction}>
        <Button type="submit" size="sm" variant="outline">
          Exit impersonation
        </Button>
      </form>
    </div>
  );
}
