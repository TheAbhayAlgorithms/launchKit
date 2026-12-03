import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { SignUpForm } from "@/features/auth/components/sign-up-form";

export default async function SignUpPage() {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });

  if (session?.user?.emailVerified) {
    redirect("/app");
  }

  return (
    <AuthShell
      title="Create account"
      description="Start your multi-tenant workspace."
    >
      <SignUpForm />
    </AuthShell>
  );
}
