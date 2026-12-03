import { AuthShell } from "@/features/auth/components/auth-shell";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthShell
      title="Reset password"
      description="Choose a strong new password for your account."
    >
      <ResetPasswordForm token={params.token ?? null} />
    </AuthShell>
  );
}
