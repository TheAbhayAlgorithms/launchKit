import { and, eq, gt, isNull, or } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { entitlementOverrides, subscriptions } from "@/db/schema";
import { PLAN_CATALOG, type PlanDefinition, type PlanKey } from "./plans";

export type FeatureKey = keyof PlanDefinition["features"];
export type LimitKey = keyof PlanDefinition["limits"];
export type SubscriptionStatus =
  "trialing" | "active" | "past_due" | "canceled" | "incomplete";

export interface EntitlementOverrideRecord {
  featureOrLimitKey: string;
  value: boolean | number | string;
  expiresAt: Date | null;
}

export interface ResolvedEntitlements {
  effectivePlanKey: PlanKey;
  status: SubscriptionStatus;
  isRestricted: boolean;
  maxSeats: number | null;
  limits: PlanDefinition["limits"];
  features: PlanDefinition["features"];
}

export class EntitlementError extends Error {
  readonly status = 403;

  constructor(message: string) {
    super(message);
    this.name = "EntitlementError";
  }
}

/**
 * Pure resolver computing effective entitlements from plan, subscription status,
 * grace period, and active overrides.
 */
export function resolveEntitlements(
  planKey: PlanKey,
  status: SubscriptionStatus,
  gracePeriodEnd: Date | null,
  overrides: EntitlementOverrideRecord[] = [],
  now: Date = new Date()
): ResolvedEntitlements {
  const graceExpired =
    status === "past_due" &&
    gracePeriodEnd !== null &&
    gracePeriodEnd.getTime() <= now.getTime();

  const isPaidActive =
    status === "active" ||
    status === "trialing" ||
    (status === "past_due" && !graceExpired);

  const effectivePlanKey: PlanKey = isPaidActive ? planKey : "free";
  const basePlan = PLAN_CATALOG[effectivePlanKey] ?? PLAN_CATALOG.free;

  const features: PlanDefinition["features"] = { ...basePlan.features };
  const limits: PlanDefinition["limits"] = { ...basePlan.limits };
  let maxSeats = basePlan.seatRules.maxSeats;

  for (const ov of overrides) {
    if (ov.expiresAt && ov.expiresAt.getTime() <= now.getTime()) {
      continue;
    }

    if (ov.featureOrLimitKey in features && typeof ov.value === "boolean") {
      features[ov.featureOrLimitKey as FeatureKey] = ov.value;
    } else if (
      ov.featureOrLimitKey in limits &&
      (typeof ov.value === "number" || ov.value === "unlimited")
    ) {
      if (ov.featureOrLimitKey === "projects") {
        limits.projects = ov.value === "unlimited" ? null : Number(ov.value);
      } else if (
        ov.featureOrLimitKey === "apiRequestsPerMonth" &&
        typeof ov.value === "number"
      ) {
        limits.apiRequestsPerMonth = ov.value;
      }
    } else if (
      ov.featureOrLimitKey === "maxSeats" &&
      (typeof ov.value === "number" || ov.value === "unlimited")
    ) {
      maxSeats = ov.value === "unlimited" ? null : Number(ov.value);
    }
  }

  return {
    effectivePlanKey,
    status,
    isRestricted:
      graceExpired || status === "canceled" || status === "incomplete",
    maxSeats,
    limits,
    features,
  };
}

/**
 * Fetches and resolves effective entitlements for an organization.
 */
export async function getEntitlements(
  organizationId: string,
  dbOverride?: Database
): Promise<ResolvedEntitlements> {
  const db = dbOverride ?? getDb();
  const now = new Date();

  const [[sub], overrides] = await Promise.all([
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, organizationId))
      .limit(1),
    db
      .select({
        featureOrLimitKey: entitlementOverrides.featureOrLimitKey,
        value: entitlementOverrides.value,
        expiresAt: entitlementOverrides.expiresAt,
      })
      .from(entitlementOverrides)
      .where(
        and(
          eq(entitlementOverrides.organizationId, organizationId),
          or(
            isNull(entitlementOverrides.expiresAt),
            gt(entitlementOverrides.expiresAt, now)
          )
        )
      ),
  ]);

  const planKey = (sub?.planKey ?? "free") as PlanKey;
  const status = (sub?.status ?? "active") as SubscriptionStatus;

  return resolveEntitlements(
    planKey,
    status,
    sub?.gracePeriodEnd ?? null,
    overrides,
    now
  );
}

/**
 * Enforces that an organization has a boolean feature enabled on the server.
 */
export async function requireFeature(
  organizationId: string,
  featureKey: FeatureKey
): Promise<ResolvedEntitlements> {
  const entitlements = await getEntitlements(organizationId);
  if (!entitlements.features[featureKey]) {
    throw new EntitlementError(
      `Your current plan (${entitlements.effectivePlanKey}) does not include ${featureKey}. Upgrade to unlock this feature.`
    );
  }
  return entitlements;
}

/**
 * Enforces that an organization has not reached its numeric resource limit.
 */
export async function checkLimit(
  organizationId: string,
  limitKey: LimitKey,
  currentCount: number
): Promise<ResolvedEntitlements> {
  const entitlements = await getEntitlements(organizationId);
  const limit = entitlements.limits[limitKey];

  if (limit !== null && currentCount >= limit) {
    throw new EntitlementError(
      `You have reached the ${limitKey} limit (${limit}) for the ${entitlements.effectivePlanKey} plan. Upgrade to increase your quota.`
    );
  }

  return entitlements;
}
