import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { SignUpForm } from "@/features/auth/components/sign-up-form";

export default async function SignUpPage() {
  const reqHeaders = await headers();
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: reqHeaders });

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
