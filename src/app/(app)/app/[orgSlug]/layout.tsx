import * as React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  getOrgBySlugForUser,
  listUserOrganizations,
} from "@/features/organizations/queries";
import { OrgSwitcher } from "@/features/organizations/components/org-switcher";

export default async function OrgWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const [ctx, userOrgs] = await Promise.all([
    getOrgBySlugForUser(orgSlug),
    listUserOrganizations(),
  ]);

  const base = `/app/${ctx.organization.slug}`;

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border border-b">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href={base}
              className="text-base font-semibold tracking-tight"
            >
              LaunchKit
            </Link>
            <OrgSwitcher
              organizations={userOrgs}
              currentOrgId={ctx.organization.id}
            />
          </div>

          <nav
            className="flex flex-wrap items-center gap-2"
            aria-label="Workspace"
          >
            <Link href={base}>
              <Button type="button" variant="ghost" size="sm">
                Overview
              </Button>
            </Link>
            <Link href={`${base}/team`}>
              <Button type="button" variant="ghost" size="sm">
                Team
              </Button>
            </Link>
            <Link href={`${base}/billing`}>
              <Button type="button" variant="ghost" size="sm">
                Billing
              </Button>
            </Link>
            <Link href={`${base}/settings`}>
              <Button type="button" variant="ghost" size="sm">
                Settings
              </Button>
            </Link>
            <Link href="/app/account/security">
              <Button type="button" variant="outline" size="sm">
                Account
              </Button>
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
