import { AuthShell } from "@/features/auth/components/auth-shell";
import { TwoFactorForm } from "@/features/auth/components/two-factor-form";

export default function TwoFactorPage() {
  return (
    <AuthShell
      title="Two-factor verification"
      description="Enter the code from your authenticator app or a backup code."
    >
      <TwoFactorForm />
    </AuthShell>
  );
}
