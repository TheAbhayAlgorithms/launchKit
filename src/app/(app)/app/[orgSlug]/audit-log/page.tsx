import { getEntitlements } from "@/features/billing/entitlements";
import { hasPermission } from "@/features/organizations/permissions";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { listAuditLogs } from "@/features/audit-log/queries";
import { AuditLogViewer } from "@/features/audit-log/components/audit-log-viewer";

export default async function OrgAuditLogPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ orgSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getOrgBySlugForUser(orgSlug);

  const [result, entitlements] = await Promise.all([
    listAuditLogs(ctx.organization.id, query),
    getEntitlements(ctx.organization.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit Log</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Append-only security and compliance log for {ctx.organization.name}.
        </p>
      </div>

      <AuditLogViewer
        organizationId={ctx.organization.id}
        orgSlug={ctx.organization.slug}
        items={result.items.map((i) => ({
          id: i.id,
          action: i.action,
          actorEmail: i.actorEmail,
          targetType: i.targetType,
          targetId: i.targetId,
          ipAddress: i.ipAddress,
          createdAt: i.createdAt.toISOString(),
        }))}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        initialAction={result.filters.action}
        initialRetentionDays={ctx.organization.auditRetentionDays}
        canUpdateRetention={hasPermission(ctx.membership.role, "org:update")}
        canExportCsv={entitlements.features.auditLogExport}
      />
    </div>
  );
}
