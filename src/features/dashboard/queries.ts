import { count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  invitations,
  members,
  projects,
  subscriptions,
} from "@/db/schema";
import { getUsageSummary } from "@/features/billing/usage";
import { requirePermission } from "@/lib/org-guards";

/**
 * Loads real-data overview metrics, recent activity, and onboarding checklist
 * for an organization dashboard.
 */
export async function getOrgOverviewData(
  organizationId: string,
  userTwoFactorEnabled: boolean
) {
  await requirePermission(organizationId, "org:read");
  const db = getDb();

  const [
    [memberCount],
    [projectCount],
    [inviteCount],
    [sub],
    recentActivity,
    usageMeters,
  ] = await Promise.all([
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(projects)
      .where(eq(projects.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(invitations)
      .where(eq(invitations.organizationId, organizationId)),
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(eq(auditLogs.organizationId, organizationId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(6),
    getUsageSummary(organizationId),
  ]);

  const membersTotal = memberCount?.value ?? 1;
  const projectsTotal = projectCount?.value ?? 0;

  const checklist = [
    {
      id: "workspace",
      label: "Create your organization workspace",
      done: true,
    },
    {
      id: "project",
      label: "Create your first project",
      done: projectsTotal > 0,
    },
    {
      id: "team",
      label: "Invite a teammate",
      done: membersTotal > 1 || (inviteCount?.value ?? 0) > 0,
    },
    {
      id: "2fa",
      label: "Enable two-factor authentication",
      done: userTwoFactorEnabled,
    },
  ];

  return {
    memberCount: membersTotal,
    projectCount: projectsTotal,
    planKey: sub?.planKey ?? "free",
    subscriptionStatus: sub?.status ?? "active",
    usageMeters,
    recentActivity,
    checklist,
  };
}
