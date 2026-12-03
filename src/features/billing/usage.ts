import { and, count, eq, sql } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { members, projects, usageRecords } from "@/db/schema";
import { getEntitlements } from "./entitlements";

export function getCurrentPeriodKey(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export type WarningLevel = "none" | "warning_80" | "limit_100";

export function computeWarningLevel(
  used: number,
  limit: number | null
): WarningLevel {
  if (limit === null || limit <= 0) {
    return "none";
  }
  const ratio = used / limit;
  if (ratio >= 1) {
    return "limit_100";
  }
  if (ratio >= 0.8) {
    return "warning_80";
  }
  return "none";
}

/**
 * Atomically increments a per-period usage counter in PostgreSQL only if
 * `current + amount <= limit`. Concurrent requests cannot race past `limit`.
 */
export async function consumeUsageQuota(
  organizationId: string,
  metricKey: string,
  limit: number | null,
  amount = 1,
  dbOverride?: Database
): Promise<{ allowed: boolean; count: number }> {
  if (amount <= 0) {
    throw new Error("Usage amount must be positive");
  }

  if (limit !== null && amount > limit) {
    return { allowed: false, count: 0 };
  }

  const db = dbOverride ?? getDb();
  const periodKey = getCurrentPeriodKey();

  if (limit === null) {
    const [row] = await db
      .insert(usageRecords)
      .values({
        organizationId,
        metricKey,
        periodKey,
        count: amount,
      })
      .onConflictDoUpdate({
        target: [
          usageRecords.organizationId,
          usageRecords.metricKey,
          usageRecords.periodKey,
        ],
        set: {
          count: sql`${usageRecords.count} + ${amount}`,
          updatedAt: new Date(),
        },
      })
      .returning({ count: usageRecords.count });

    return { allowed: true, count: row?.count ?? amount };
  }

  const [row] = await db
    .insert(usageRecords)
    .values({
      organizationId,
      metricKey,
      periodKey,
      count: amount,
    })
    .onConflictDoUpdate({
      target: [
        usageRecords.organizationId,
        usageRecords.metricKey,
        usageRecords.periodKey,
      ],
      set: {
        count: sql`${usageRecords.count} + ${amount}`,
        updatedAt: new Date(),
      },
      setWhere: sql`${usageRecords.count} + ${amount} <= ${limit}`,
    })
    .returning({ count: usageRecords.count });

  if (!row) {
    const [existing] = await db
      .select({ count: usageRecords.count })
      .from(usageRecords)
      .where(
        and(
          eq(usageRecords.organizationId, organizationId),
          eq(usageRecords.metricKey, metricKey),
          eq(usageRecords.periodKey, periodKey)
        )
      )
      .limit(1);

    return { allowed: false, count: existing?.count ?? limit };
  }

  return { allowed: true, count: row.count };
}

export interface UsageMeterItem {
  key: string;
  label: string;
  used: number;
  limit: number | null;
  warning: WarningLevel;
}

/**
 * Returns usage meters and warning levels for the organization's billing page.
 */
export async function getUsageSummary(
  organizationId: string
): Promise<UsageMeterItem[]> {
  const db = getDb();
  const periodKey = getCurrentPeriodKey();
  const entitlements = await getEntitlements(organizationId, db);

  const [[seatRow], [projectRow], [apiRow]] = await Promise.all([
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(projects)
      .where(eq(projects.organizationId, organizationId)),
    db
      .select({ value: usageRecords.count })
      .from(usageRecords)
      .where(
        and(
          eq(usageRecords.organizationId, organizationId),
          eq(usageRecords.metricKey, "api_requests"),
          eq(usageRecords.periodKey, periodKey)
        )
      )
      .limit(1),
  ]);

  const seatsUsed = seatRow?.value ?? 1;
  const projectsUsed = projectRow?.value ?? 0;
  const apiUsed = apiRow?.value ?? 0;

  return [
    {
      key: "seats",
      label: "Team seats",
      used: seatsUsed,
      limit: entitlements.maxSeats,
      warning: computeWarningLevel(seatsUsed, entitlements.maxSeats),
    },
    {
      key: "projects",
      label: "Projects",
      used: projectsUsed,
      limit: entitlements.limits.projects,
      warning: computeWarningLevel(projectsUsed, entitlements.limits.projects),
    },
    {
      key: "api_requests",
      label: "API requests (this month)",
      used: apiUsed,
      limit: entitlements.limits.apiRequestsPerMonth,
      warning: computeWarningLevel(
        apiUsed,
        entitlements.limits.apiRequestsPerMonth
      ),
    },
  ];
}
