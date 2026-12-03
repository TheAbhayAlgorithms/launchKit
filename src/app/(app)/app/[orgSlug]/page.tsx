import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { getOrgOverviewData } from "@/features/dashboard/queries";
import { UsageMeters } from "@/features/billing/components/usage-meters";

export default async function OrgOverviewPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);
  const overview = await getOrgOverviewData(
    ctx.organization.id,
    Boolean(ctx.user.twoFactorEnabled)
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {ctx.organization.name}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Role:{" "}
          <span className="text-foreground font-medium">
            {ctx.membership.role}
          </span>
        </p>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Members</p>
          <p className="mt-1 text-2xl font-semibold">{overview.memberCount}</p>
        </div>
        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Projects</p>
          <p className="mt-1 text-2xl font-semibold">{overview.projectCount}</p>
        </div>
        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Plan</p>
          <p className="mt-1 text-2xl font-semibold capitalize">
            {overview.planKey}{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({overview.subscriptionStatus})
            </span>
          </p>
        </div>
      </section>

      {/* Onboarding Checklist */}
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-base font-semibold">Getting started</h2>
        <ul className="mt-4 space-y-2.5">
          {overview.checklist.map((item) => (
            <li key={item.id} className="flex items-center gap-2.5 text-sm">
              {item.done ? (
                <CheckCircle2 className="text-primary h-4 w-4" />
              ) : (
                <Circle className="text-muted-foreground h-4 w-4" />
              )}
              <span
                className={
                  item.done
                    ? "text-muted-foreground line-through"
                    : "font-medium"
                }
              >
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <UsageMeters meters={overview.usageMeters} />

      {/* Recent Activity */}
      <section className="border-border bg-card rounded-lg border p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Recent activity</h2>
          <Link
            href={`/app/${orgSlug}/projects`}
            className="text-xs font-medium underline underline-offset-4"
          >
            View projects
          </Link>
        </div>
        {overview.recentActivity.length === 0 ? (
          <p className="text-muted-foreground mt-3 text-sm">
            No recent activity recorded yet.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {overview.recentActivity.map((act) => (
              <li
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <span className="font-mono text-xs">{act.action}</span>
                <span className="text-muted-foreground text-xs">
                  {act.createdAt.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
