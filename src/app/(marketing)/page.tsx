import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export default function MarketingHomePage() {
  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-semibold tracking-tight">
            LaunchKit
          </Link>
          <nav className="flex items-center gap-3" aria-label="Primary">
            <Link href="/sign-in">
              <Button type="button" variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link href="/app">
              <Button type="button" size="sm">
                Dashboard
              </Button>
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-muted-foreground text-sm font-medium">
            Module 1 · Foundation
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            Multi-tenant SaaS starter built for production.
          </h1>
          <p className="text-muted-foreground mt-4 text-base sm:text-lg">
            Next.js 16.5 App Router, strict TypeScript, Tailwind CSS design
            tokens, Zod-validated environment configuration, and structured
            logging.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/sign-in">
              <Button type="button">Get started</Button>
            </Link>
            <Link href="/app">
              <Button type="button" variant="outline">
                Open app shell
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
