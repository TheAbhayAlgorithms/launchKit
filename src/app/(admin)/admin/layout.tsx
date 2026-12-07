import * as React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { requirePlatformAdmin } from "@/lib/admin-guards";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const adminSession = await requirePlatformAdmin();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border bg-card border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-base font-semibold">
              LaunchKit Admin
            </Link>
            <nav className="flex flex-wrap gap-2" aria-label="Admin navigation">
              <Link href="/admin">
                <Button type="button" variant="ghost" size="sm">
                  Metrics
                </Button>
              </Link>
              <Link href="/admin/users">
                <Button type="button" variant="ghost" size="sm">
                  Users
                </Button>
              </Link>
              <Link href="/admin/organizations">
                <Button type="button" variant="ghost" size="sm">
                  Organizations
                </Button>
              </Link>
              <Link href="/admin/billing">
                <Button type="button" variant="ghost" size="sm">
                  Billing &amp; Webhooks
                </Button>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-muted-foreground hidden text-xs sm:inline">
              {adminSession.user.email}
            </span>
            <Link href="/app">
              <Button type="button" variant="outline" size="sm">
                Exit Admin
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
