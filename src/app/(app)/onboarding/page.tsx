import { requireVerifiedUser } from "@/lib/auth-guards";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { CreateOrgForm } from "@/features/organizations/components/create-org-form";

export default async function OnboardingPage() {
  await requireVerifiedUser();

  return (
    <AuthShell
      title="Create your workspace"
      description="Set up an organization to collaborate with your team."
    >
      <CreateOrgForm />
    </AuthShell>
  );
}
