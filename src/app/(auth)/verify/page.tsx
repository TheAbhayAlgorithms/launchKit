import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/components/ui/button";

export default async function VerifyEmailPage() {
  const reqHeaders = await headers();
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (session?.user?.emailVerified) {
    redirect("/app");
  }

  return (
    <AuthShell
      title="Verify your email"
      description="A verification link is required before accessing your workspace."
    >
      <div className="space-y-4">
        <p className="text-muted-foreground text-sm">
          Check your inbox (or local server console logs during development) and
          click the verification link we sent you.
        </p>
        <Link href="/sign-in" className="block">
          <Button type="button" variant="outline" className="w-full">
            Back to sign in
          </Button>
        </Link>
      </div>
    </AuthShell>
  );
}
