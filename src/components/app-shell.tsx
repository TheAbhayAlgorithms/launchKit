"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/command-palette";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { OrgSwitcher } from "@/features/organizations/components/org-switcher";
import { authClient } from "@/lib/auth-client";

interface OrgOption {
  id: string;
  name: string;
  slug: string;
  role: string;
}

interface AppShellProps {
  orgSlug: string;
  orgId: string;
  orgName: string;
  organizations: OrgOption[];
  userEmail: string;
  pastDueMessage: string | null;
  impersonation?: { expiresAt: string } | null;
  children: React.ReactNode;
}

export function AppShell({
  orgSlug,
  orgId,
  orgName,
  organizations,
  userEmail,
  pastDueMessage,
  impersonation,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  const base = `/app/${orgSlug}`;
  const navItems = [
    { label: "Overview", href: base },
    { label: "Projects", href: `${base}/projects` },
    { label: "Team", href: `${base}/team` },
    { label: "Billing", href: `${base}/billing` },
    { label: "API Keys", href: `${base}/api-keys` },
    { label: "Audit Log", href: `${base}/audit-log` },
    { label: "Settings", href: `${base}/settings` },
  ];

  const accountItems = [
    { label: "Profile", href: "/app/account/profile" },
    { label: "Security", href: "/app/account/security" },
    { label: "Notifications", href: "/app/account/notifications" },
  ];

  const currentSection =
    navItems.find((n) => n.href === pathname)?.label ?? "Workspace";

  async function onSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href={base} className="text-base font-semibold tracking-tight">
            LaunchKit
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="hover:bg-accent rounded p-1 md:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <OrgSwitcher organizations={organizations} currentOrgId={orgId} />

        <nav className="space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-border border-t pt-4">
          <p className="text-muted-foreground px-3 text-xs font-medium">
            Account
          </p>
          <nav className="mt-2 space-y-1" aria-label="Account navigation">
            {accountItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className="text-muted-foreground hover:bg-accent/60 hover:text-foreground block rounded-md px-3 py-1.5 text-sm"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="border-border border-t pt-4">
        <p className="text-muted-foreground truncate text-xs">{userEmail}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 w-full justify-start px-2"
          onClick={onSignOut}
        >
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="border-border bg-card hidden w-64 shrink-0 border-r md:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="bg-card relative z-50 w-64 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border bg-card/50 border-b">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Open navigation menu"
                className="md:hidden"
                onClick={() => setMobileNavOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </Button>
              <nav aria-label="Breadcrumb" className="text-sm">
                <span className="text-muted-foreground">{orgName}</span>
                <span className="text-muted-foreground mx-1.5">/</span>
                <span className="font-medium">{currentSection}</span>
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <CommandPalette orgSlug={orgSlug} />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {impersonation ? (
          <ImpersonationBanner
            userEmail={userEmail}
            expiresAt={impersonation.expiresAt}
          />
        ) : null}

        {pastDueMessage ? (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/10 text-destructive border-b px-4 py-2.5 text-center text-sm"
          >
            {pastDueMessage}{" "}
            <Link href={`${base}/billing`} className="font-semibold underline">
              Update billing
            </Link>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
