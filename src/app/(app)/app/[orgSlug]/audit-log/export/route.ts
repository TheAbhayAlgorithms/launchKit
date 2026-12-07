import { desc, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";
import { formatAuditLogsCsv } from "@/features/audit-log/csv";
import {
  EntitlementError,
  requireFeature,
} from "@/features/billing/entitlements";
import {
  AuthorizationError,
  requireOrgMembership,
  requirePermission,
} from "@/lib/org-guards";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await context.params;
    const ctx = await requireOrgMembership(orgSlug, "slug");
    await requirePermission(ctx.organization.id, "audit:read");
    await requireFeature(ctx.organization.id, "auditLogExport");

    const db = getDb();
    const rows = await db
      .select({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
        action: auditLogs.action,
        actorId: auditLogs.actorId,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        ipAddress: auditLogs.ipAddress,
        metadata: auditLogs.metadata,
      })
      .from(auditLogs)
      .where(eq(auditLogs.organizationId, ctx.organization.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(5000);

    const csv = formatAuditLogsCsv(rows);

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${ctx.organization.slug}-audit-log.csv"`,
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError || err instanceof EntitlementError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
