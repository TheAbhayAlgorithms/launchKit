import { and, count, desc, eq, gte, ilike, lte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { requirePermission } from "@/lib/org-guards";

export const auditFilterSchema = z.object({
  action: z.string().trim().max(100).default(""),
  from: z.string().trim().default(""),
  to: z.string().trim().default(""),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/**
 * Lists filterable, paginated audit log entries for an organization.
 */
export async function listAuditLogs(
  organizationId: string,
  rawQuery: Record<string, string | string[] | undefined> = {}
) {
  await requirePermission(organizationId, "audit:read");
  const filters = auditFilterSchema.parse(rawQuery);
  const db = getDb();

  const conditions = [eq(auditLogs.organizationId, organizationId)];

  if (filters.action) {
    conditions.push(ilike(auditLogs.action, `%${filters.action}%`));
  }
  if (filters.from) {
    const fromDate = new Date(filters.from);
    if (!Number.isNaN(fromDate.getTime())) {
      conditions.push(gte(auditLogs.createdAt, fromDate));
    }
  }
  if (filters.to) {
    const toDate = new Date(filters.to);
    if (!Number.isNaN(toDate.getTime())) {
      conditions.push(lte(auditLogs.createdAt, toDate));
    }
  }

  const whereClause = and(...conditions);
  const offset = (filters.page - 1) * filters.pageSize;

  const [items, [totalRow]] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        actorId: auditLogs.actorId,
        actorEmail: users.email,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        ipAddress: auditLogs.ipAddress,
        userAgent: auditLogs.userAgent,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt))
      .limit(filters.pageSize)
      .offset(offset),
    db.select({ value: count() }).from(auditLogs).where(whereClause),
  ]);

  const total = totalRow?.value ?? 0;

  return {
    items,
    total,
    page: filters.page,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    filters,
  };
}
