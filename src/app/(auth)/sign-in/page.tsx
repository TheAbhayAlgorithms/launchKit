import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getSafeRedirectUrl } from "@/lib/auth-guards";
import { getEnv } from "@/lib/env";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { SignInForm } from "@/features/auth/components/sign-in-form";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const reqHeaders = await headers();
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: reqHeaders });
  const params = await searchParams;
  const redirectTo = getSafeRedirectUrl(params.redirect);

  if (session?.user?.emailVerified) {
    redirect(redirectTo);
  }

  const env = getEnv();
  const oauthEnabled = {
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
  };

  return (
    <AuthShell
      title="Sign in"
      description="Sign in to your LaunchKit workspace."
    >
      <SignInForm redirectTo={redirectTo} oauthEnabled={oauthEnabled} />
    </AuthShell>
  );
}
