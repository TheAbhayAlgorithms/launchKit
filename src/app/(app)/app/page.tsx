import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { requireVerifiedUser } from "@/lib/auth-guards";

export default async function AppHomePage() {
  const session = await requireVerifiedUser();

  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <div className="border-border flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-xl font-semibold">Tenant Application</h1>
          <p className="text-muted-foreground text-sm">
            Signed in as {session.user.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app/account/security">
            <Button type="button" variant="outline" size="sm">
              Security settings
            </Button>
          </Link>
          <ThemeToggle />
        </div>
      </div>
      <p className="text-muted-foreground mt-6 text-sm">
        Protected workspace routes and organization switcher will be wired in
        Module 4.
      </p>
    </main>
  );
}
