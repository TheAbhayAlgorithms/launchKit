import { and, asc, count, desc, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/db";
import { projects } from "@/db/schema";
import { requirePermission } from "@/lib/org-guards";
import { listProjectsQuerySchema } from "./schemas";

/**
 * Lists tenant-scoped projects with search, sort, and pagination.
 * Always filters by server-verified `organizationId`.
 */
export async function listProjects(
  organizationId: string,
  rawQuery: Record<string, string | string[] | undefined> = {}
) {
  await requirePermission(organizationId, "projects:read");
  const query = listProjectsQuerySchema.parse(rawQuery);
  const db = getDb();

  const searchCondition = query.search
    ? or(
        ilike(projects.name, `%${query.search}%`),
        ilike(projects.description, `%${query.search}%`)
      )
    : undefined;

  const whereClause = searchCondition
    ? and(eq(projects.organizationId, organizationId), searchCondition)
    : eq(projects.organizationId, organizationId);

  const orderBy =
    query.sort === "name"
      ? asc(projects.name)
      : query.sort === "oldest"
        ? asc(projects.createdAt)
        : desc(projects.createdAt);

  const offset = (query.page - 1) * query.pageSize;

  const [items, [totalRow]] = await Promise.all([
    db
      .select()
      .from(projects)
      .where(whereClause)
      .orderBy(orderBy)
      .limit(query.pageSize)
      .offset(offset),
    db.select({ value: count() }).from(projects).where(whereClause),
  ]);

  const total = totalRow?.value ?? 0;

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    search: query.search,
    sort: query.sort,
  };
}
