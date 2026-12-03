import { describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { organizations, usageRecords } from "@/db/schema";
import { runSeed } from "@/db/seed";
import { consumeUsageQuota, getCurrentPeriodKey } from "../usage";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "atomic usage counters (PostgreSQL concurrency integration)",
  () => {
    it("prevents concurrent requests from exceeding the limit", async () => {
      await runSeed();
      const db = getDb();

      const [acme] = await db
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.slug, "acme"))
        .limit(1);
      expect(acme).toBeDefined();

      const metricKey = `concurrency_test_${Date.now()}`;
      const periodKey = getCurrentPeriodKey();
      const limit = 4;

      // Fire 10 parallel requests each consuming 1 unit against a limit of 4
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          consumeUsageQuota(acme!.id, metricKey, limit, 1, db)
        )
      );

      const allowedCount = results.filter((r) => r.allowed).length;
      const blockedCount = results.filter((r) => !r.allowed).length;

      expect(allowedCount).toBe(4);
      expect(blockedCount).toBe(6);

      const [stored] = await db
        .select({ count: usageRecords.count })
        .from(usageRecords)
        .where(
          and(
            eq(usageRecords.organizationId, acme!.id),
            eq(usageRecords.metricKey, metricKey),
            eq(usageRecords.periodKey, periodKey)
          )
        )
        .limit(1);

      expect(stored?.count).toBe(4);

      await db
        .delete(usageRecords)
        .where(
          and(
            eq(usageRecords.organizationId, acme!.id),
            eq(usageRecords.metricKey, metricKey)
          )
        );
    });
  }
);
