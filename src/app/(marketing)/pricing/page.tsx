import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { PricingTable } from "@/features/billing/components/pricing-table";

export default function PublicPricingPage() {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-semibold tracking-tight">
            LaunchKit
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/sign-in">
              <Button type="button" variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Simple, seat-based pricing
          </h1>
          <p className="text-muted-foreground mt-2">
            Start free with up to 3 seats. Upgrade anytime with a 14-day Pro
            trial.
          </p>
        </div>

        <PricingTable />
      </main>
    </div>
  );
}
