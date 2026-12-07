import { and, eq, lt } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { auditLogs, organizations } from "@/db/schema";

/**
 * Deletes audit log entries older than each organization's configured `auditRetentionDays`.
 * Intended to run exclusively from the scheduled retention cron job.
 */
export async function purgeExpiredAuditLogs(
  dbOverride?: Database
): Promise<{ organizationsChecked: number; deletedCount: number }> {
  const db = dbOverride ?? getDb();
  const orgs = await db
    .select({
      id: organizations.id,
      auditRetentionDays: organizations.auditRetentionDays,
    })
    .from(organizations);

  let deletedCount = 0;

  for (const org of orgs) {
    const cutoff = new Date(
      Date.now() - org.auditRetentionDays * 24 * 60 * 60 * 1000
    );
    const deleted = await db
      .delete(auditLogs)
      .where(
        and(
          eq(auditLogs.organizationId, org.id),
          lt(auditLogs.createdAt, cutoff)
        )
      )
      .returning({ id: auditLogs.id });

    deletedCount += deleted.length;
  }

  return { organizationsChecked: orgs.length, deletedCount };
}
