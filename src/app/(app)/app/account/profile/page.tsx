import Link from "next/link";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { AccountDataControls } from "@/features/auth/components/account-data-controls";

export default async function ProfileSettingsPage() {
  const session = await requireVerifiedUser();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="border-border mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
          <p className="text-muted-foreground text-sm">
            Manage your personal account details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app">
            <Button type="button" variant="outline" size="sm">
              Back to app
            </Button>
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <div className="space-y-6">
        <section className="border-border bg-card rounded-lg border p-6">
          <ProfileForm
            initialName={session.user.name}
            email={session.user.email}
          />
        </section>

        <AccountDataControls userEmail={session.user.email} />
      </div>
    </main>
  );
}
