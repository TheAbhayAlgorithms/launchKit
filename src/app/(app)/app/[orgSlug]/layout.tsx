import * as React from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { subscriptions } from "@/db/schema";
import {
  getOrgBySlugForUser,
  listUserOrganizations,
} from "@/features/organizations/queries";
import { AppShell } from "@/components/app-shell";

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

  const db = getDb();
  const [sub] = await db
    .select({
      status: subscriptions.status,
      gracePeriodEnd: subscriptions.gracePeriodEnd,
    })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, ctx.organization.id))
    .limit(1);

  let pastDueMessage: string | null = null;
  if (sub?.status === "past_due") {
    const now = new Date();
    const graceExpired =
      sub.gracePeriodEnd !== null && sub.gracePeriodEnd <= now;
    pastDueMessage = graceExpired
      ? "Payment past due and grace period has expired. Workspace access is restricted until payment is updated (your data is preserved)."
      : `Payment past due. Update your payment method${sub.gracePeriodEnd ? ` before ${sub.gracePeriodEnd.toLocaleDateString()}` : ""} to avoid restricted access.`;
  }

  const impersonation = ctx.session.impersonatedBy
    ? { expiresAt: ctx.session.expiresAt.toISOString() }
    : null;

  return (
    <AppShell
      orgSlug={ctx.organization.slug}
      orgId={ctx.organization.id}
      orgName={ctx.organization.name}
      organizations={userOrgs}
      userEmail={ctx.user.email}
      pastDueMessage={pastDueMessage}
      impersonation={impersonation}
    >
      {children}
    </AppShell>
  );
}
