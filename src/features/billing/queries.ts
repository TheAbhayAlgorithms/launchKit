import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { members, subscriptions } from "@/db/schema";
import { requirePermission } from "@/lib/org-guards";

/**
 * Loads the webhook-synced subscription and seat count for an organization.
 */
export async function getOrganizationBillingState(organizationId: string) {
  await requirePermission(organizationId, "billing:read");
  const db = getDb();

  const [[sub], [seatCount]] = await Promise.all([
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1),
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, organizationId)),
  ]);

  return {
    subscription: sub ?? null,
    seatsUsed: seatCount?.value ?? 1,
  };
}
