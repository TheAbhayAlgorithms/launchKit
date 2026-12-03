import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { members, subscriptions } from "@/db/schema";
import { getBillingProvider, type BillingProvider } from "@/lib/billing";
import { logger } from "@/lib/logger";

/**
 * Syncs the organization's current member count to its active paid subscription.
 */
export async function syncOrganizationSeats(
  organizationId: string,
  providerOverride?: BillingProvider
): Promise<void> {
  const db = getDb();
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);

  if (
    !sub?.providerSubscriptionId ||
    (sub.status !== "active" && sub.status !== "trialing")
  ) {
    return;
  }

  const [seatRow] = await db
    .select({ value: count() })
    .from(members)
    .where(eq(members.organizationId, organizationId));

  const seats = Math.max(1, seatRow?.value ?? 1);

  try {
    const provider = providerOverride ?? getBillingProvider();
    await provider.updateSeats(sub.providerSubscriptionId, seats);
    await db
      .update(subscriptions)
      .set({ seats })
      .where(eq(subscriptions.id, sub.id));
  } catch (err) {
    logger.warn("Seat sync skipped or failed", {
      organizationId,
      seats,
      error: err,
    });
  }
}

/**
 * Cancels an organization's active provider subscription before deleting the organization.
 */
export async function cancelOrganizationSubscriptionBeforeDelete(
  organizationId: string,
  providerOverride?: BillingProvider
): Promise<void> {
  const db = getDb();
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);

  if (!sub?.providerSubscriptionId || sub.status === "canceled") {
    return;
  }

  const provider = providerOverride ?? getBillingProvider();
  await provider.cancelSubscription({
    providerSubscriptionId: sub.providerSubscriptionId,
    atPeriodEnd: false,
  });
}
