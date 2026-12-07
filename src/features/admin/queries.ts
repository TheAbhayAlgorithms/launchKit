import { count, desc, eq, gte, ilike, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  organizations,
  subscriptions,
  users,
  webhookEvents,
} from "@/db/schema";
import { requirePlatformAdmin } from "@/lib/admin-guards";

export interface MrrByCurrency {
  currency: string;
  mrrMinor: number;
}

/**
 * Computes platform SaaS metrics: signups, active subscriptions, MRR per currency, and churn.
 */
export async function getAdminMetrics() {
  await requirePlatformAdmin();
  const db = getDb();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [[totalUsersRow], [recentSignupsRow], allSubs] = await Promise.all([
    db.select({ value: count() }).from(users),
    db
      .select({ value: count() })
      .from(users)
      .where(gte(users.createdAt, thirtyDaysAgo)),
    db.select().from(subscriptions),
  ]);

  let activeSubscriptions = 0;
  let trialingSubscriptions = 0;
  let canceledSubscriptions = 0;
  const mrrMap = new Map<string, number>();

  for (const sub of allSubs) {
    if (sub.status === "active" && sub.planKey !== "free") {
      activeSubscriptions += 1;
      const monthlyMinor =
        sub.interval === "year"
          ? Math.round((sub.unitAmountMinor * sub.seats) / 12)
          : sub.unitAmountMinor * sub.seats;
      mrrMap.set(sub.currency, (mrrMap.get(sub.currency) ?? 0) + monthlyMinor);
    } else if (sub.status === "trialing") {
      trialingSubscriptions += 1;
    } else if (sub.status === "canceled") {
      canceledSubscriptions += 1;
    }
  }

  const mrrByCurrency: MrrByCurrency[] = Array.from(mrrMap.entries()).map(
    ([currency, mrrMinor]) => ({ currency, mrrMinor })
  );

  return {
    totalUsers: totalUsersRow?.value ?? 0,
    signupsLast30Days: recentSignupsRow?.value ?? 0,
    activeSubscriptions,
    trialingSubscriptions,
    canceledSubscriptions,
    mrrByCurrency,
  };
}

/**
 * Searches users for the platform admin directory.
 */
export async function searchAdminUsers(search = "") {
  await requirePlatformAdmin();
  const db = getDb();

  const whereClause = search.trim()
    ? or(
        ilike(users.email, `%${search.trim()}%`),
        ilike(users.name, `%${search.trim()}%`)
      )
    : undefined;

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      banned: users.banned,
      banReason: users.banReason,
      twoFactorEnabled: users.twoFactorEnabled,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(whereClause)
    .orderBy(desc(users.createdAt))
    .limit(50);
}

/**
 * Searches organizations with their current subscription state.
 */
export async function searchAdminOrganizations(search = "") {
  await requirePlatformAdmin();
  const db = getDb();

  const whereClause = search.trim()
    ? or(
        ilike(organizations.name, `%${search.trim()}%`),
        ilike(organizations.slug, `%${search.trim()}%`)
      )
    : undefined;

  return db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      createdAt: organizations.createdAt,
      planKey: subscriptions.planKey,
      status: subscriptions.status,
      seats: subscriptions.seats,
    })
    .from(organizations)
    .leftJoin(subscriptions, eq(subscriptions.organizationId, organizations.id))
    .where(whereClause)
    .orderBy(desc(organizations.createdAt))
    .limit(50);
}

/**
 * Lists recent subscriptions and webhook events (including failed events for replay).
 */
export async function listSubscriptionsAndWebhooks() {
  await requirePlatformAdmin();
  const db = getDb();

  const [subs, events] = await Promise.all([
    db
      .select({
        id: subscriptions.id,
        organizationId: subscriptions.organizationId,
        orgName: organizations.name,
        orgSlug: organizations.slug,
        planKey: subscriptions.planKey,
        status: subscriptions.status,
        interval: subscriptions.interval,
        seats: subscriptions.seats,
        unitAmountMinor: subscriptions.unitAmountMinor,
        currency: subscriptions.currency,
      })
      .from(subscriptions)
      .innerJoin(
        organizations,
        eq(subscriptions.organizationId, organizations.id)
      )
      .orderBy(desc(subscriptions.updatedAt))
      .limit(50),
    db
      .select()
      .from(webhookEvents)
      .orderBy(desc(webhookEvents.createdAt))
      .limit(50),
  ]);

  return { subscriptions: subs, webhookEvents: events };
}
