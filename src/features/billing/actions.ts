"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import {
  billingCustomers,
  members,
  projects,
  subscriptions,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { getBillingProvider, type BillingProvider } from "@/lib/billing";
import { getEnv } from "@/lib/env";
import { requirePermission } from "@/lib/org-guards";
import { PLAN_CATALOG, resolvePlanPriceId, type PlanKey } from "./plans";
import { orgBillingActionSchema, startCheckoutSchema } from "./schemas";
import { syncSubscriptionSnapshot } from "./webhooks";

export interface CheckoutActionResult {
  ok: boolean;
  error?: string;
  url?: string;
}

export interface ProrationPreviewActionResult {
  ok: boolean;
  error?: string;
  data?: {
    amountDueMinor: number;
    currency: string;
    prorationDate: string;
  };
}

export interface BillingMutationResult {
  ok: boolean;
  error?: string;
}

async function checkDowngradeEligibility(
  organizationId: string,
  targetPlanKey: PlanKey
): Promise<string | null> {
  const db = getDb();
  const targetPlan = PLAN_CATALOG[targetPlanKey];

  const [[seatRow], [projectRow]] = await Promise.all([
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, organizationId)),
    db
      .select({ value: count() })
      .from(projects)
      .where(eq(projects.organizationId, organizationId)),
  ]);

  const seatsUsed = seatRow?.value ?? 1;
  const projectsUsed = projectRow?.value ?? 0;

  if (
    targetPlan.seatRules.maxSeats !== null &&
    seatsUsed > targetPlan.seatRules.maxSeats
  ) {
    return `Cannot switch to ${targetPlan.name}: your organization currently has ${seatsUsed} members, but ${targetPlan.name} allows at most ${targetPlan.seatRules.maxSeats} seats. Remove ${seatsUsed - targetPlan.seatRules.maxSeats} member(s) first.`;
  }

  if (
    targetPlan.limits.projects !== null &&
    projectsUsed > targetPlan.limits.projects
  ) {
    return `Cannot switch to ${targetPlan.name}: your organization currently has ${projectsUsed} projects, but ${targetPlan.name} allows at most ${targetPlan.limits.projects}. Archive or delete ${projectsUsed - targetPlan.limits.projects} project(s) first.`;
  }

  return null;
}

/**
 * Starts a Hosted Checkout session for the active organization.
 */
export async function startCheckoutAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<CheckoutActionResult> {
  const parsed = startCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid plan selection." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );
  const db = getDb();
  const env = getEnv();
  const provider = providerOverride ?? getBillingProvider();

  const [existingSub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, ctx.organization.id))
    .limit(1);

  if (
    existingSub &&
    existingSub.planKey !== "free" &&
    (existingSub.status === "active" || existingSub.status === "trialing")
  ) {
    return {
      ok: false,
      error:
        "This organization already has an active paid subscription. Use plan change below.",
    };
  }

  let [customerRow] = await db
    .select()
    .from(billingCustomers)
    .where(eq(billingCustomers.organizationId, ctx.organization.id))
    .limit(1);

  if (!customerRow) {
    const providerCustomerId = await provider.ensureCustomer({
      organizationId: ctx.organization.id,
      organizationName: ctx.organization.name,
      email: ctx.user.email,
    });

    await db
      .insert(billingCustomers)
      .values({
        organizationId: ctx.organization.id,
        provider: provider.name,
        providerCustomerId,
      })
      .onConflictDoNothing({ target: billingCustomers.organizationId });

    [customerRow] = await db
      .select()
      .from(billingCustomers)
      .where(eq(billingCustomers.organizationId, ctx.organization.id))
      .limit(1);
  }

  if (!customerRow) {
    return { ok: false, error: "Failed to initialize billing customer." };
  }

  const [seatCount] = await db
    .select({ value: count() })
    .from(members)
    .where(eq(members.organizationId, ctx.organization.id));

  const quantity = Math.max(1, seatCount?.value ?? 1);
  const plan = PLAN_CATALOG[parsed.data.planKey];
  const priceId = resolvePlanPriceId(parsed.data.planKey, parsed.data.interval);

  const alreadyTrialed = Boolean(existingSub?.trialEnd);
  const trialDays =
    !alreadyTrialed && plan.trialDays > 0 ? plan.trialDays : undefined;

  const baseUrl = env.NEXT_PUBLIC_APP_URL;
  const bucket = Math.floor(Date.now() / (5 * 60 * 1000));
  const idempotencyKey = `checkout:${ctx.organization.id}:${parsed.data.planKey}:${parsed.data.interval}:${bucket}`;

  const session = await provider.createCheckoutSession({
    customerId: customerRow.providerCustomerId,
    organizationId: ctx.organization.id,
    priceId,
    quantity,
    trialDays,
    successUrl: `${baseUrl}/app/${ctx.organization.slug}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${baseUrl}/app/${ctx.organization.slug}/billing`,
    idempotencyKey,
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "billing.checkout_started",
    targetType: "organization",
    targetId: ctx.organization.id,
    metadata: {
      planKey: parsed.data.planKey,
      interval: parsed.data.interval,
      quantity,
    },
  });

  return { ok: true, url: session.url };
}

/**
 * Previews prorated invoice amount before confirming a plan or interval change.
 */
export async function previewPlanChangeAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<ProrationPreviewActionResult> {
  const parsed = startCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid plan selection." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );

  const blockReason = await checkDowngradeEligibility(
    ctx.organization.id,
    parsed.data.planKey
  );
  if (blockReason) {
    return { ok: false, error: blockReason };
  }

  const db = getDb();
  const [[sub], [customerRow], [seatRow]] = await Promise.all([
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, ctx.organization.id))
      .limit(1),
    db
      .select()
      .from(billingCustomers)
      .where(eq(billingCustomers.organizationId, ctx.organization.id))
      .limit(1),
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, ctx.organization.id)),
  ]);

  if (!sub?.providerSubscriptionId || !customerRow) {
    return { ok: false, error: "No active paid subscription to preview." };
  }

  const provider = providerOverride ?? getBillingProvider();
  const newPriceId = resolvePlanPriceId(
    parsed.data.planKey,
    parsed.data.interval
  );
  const preview = await provider.previewProration({
    customerId: customerRow.providerCustomerId,
    providerSubscriptionId: sub.providerSubscriptionId,
    newPriceId,
    quantity: Math.max(1, seatRow?.value ?? 1),
  });

  return {
    ok: true,
    data: {
      amountDueMinor: preview.amountDueMinor,
      currency: preview.currency,
      prorationDate: preview.prorationDate.toISOString(),
    },
  };
}

/**
 * Upgrades, downgrades, or switches interval for an active paid subscription.
 */
export async function changePlanAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<BillingMutationResult> {
  const parsed = startCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid plan selection." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );

  const blockReason = await checkDowngradeEligibility(
    ctx.organization.id,
    parsed.data.planKey
  );
  if (blockReason) {
    return { ok: false, error: blockReason };
  }

  const db = getDb();
  const [[sub], [seatRow]] = await Promise.all([
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, ctx.organization.id))
      .limit(1),
    db
      .select({ value: count() })
      .from(members)
      .where(eq(members.organizationId, ctx.organization.id)),
  ]);

  if (!sub?.providerSubscriptionId) {
    return { ok: false, error: "No active paid subscription found." };
  }

  const provider = providerOverride ?? getBillingProvider();
  const priceId = resolvePlanPriceId(parsed.data.planKey, parsed.data.interval);
  const snapshot = await provider.updateSubscription({
    providerSubscriptionId: sub.providerSubscriptionId,
    priceId,
    quantity: Math.max(1, seatRow?.value ?? 1),
  });

  await syncSubscriptionSnapshot(
    db,
    ctx.organization.id,
    provider.name,
    snapshot
  );

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "billing.plan_changed",
    targetType: "subscription",
    targetId: sub.providerSubscriptionId,
    metadata: {
      planKey: parsed.data.planKey,
      interval: parsed.data.interval,
    },
  });

  revalidatePath(`/app/${ctx.organization.slug}/billing`);
  return { ok: true };
}

/**
 * Cancels the organization's paid subscription at the end of the billing period.
 */
export async function cancelSubscriptionAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<BillingMutationResult> {
  const parsed = orgBillingActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid organization." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );
  const db = getDb();

  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, ctx.organization.id))
    .limit(1);

  if (!sub?.providerSubscriptionId) {
    return { ok: false, error: "No active paid subscription to cancel." };
  }

  const provider = providerOverride ?? getBillingProvider();
  const snapshot = await provider.cancelSubscription({
    providerSubscriptionId: sub.providerSubscriptionId,
    atPeriodEnd: true,
  });

  await syncSubscriptionSnapshot(
    db,
    ctx.organization.id,
    provider.name,
    snapshot
  );

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "billing.subscription_cancel_scheduled",
    targetType: "subscription",
    targetId: sub.providerSubscriptionId,
  });

  revalidatePath(`/app/${ctx.organization.slug}/billing`);
  return { ok: true };
}

/**
 * Resumes a subscription that was scheduled to cancel at period end.
 */
export async function resumeSubscriptionAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<BillingMutationResult> {
  const parsed = orgBillingActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid organization." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );
  const db = getDb();

  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, ctx.organization.id))
    .limit(1);

  if (!sub?.providerSubscriptionId) {
    return { ok: false, error: "No subscription found to resume." };
  }

  const provider = providerOverride ?? getBillingProvider();
  const snapshot = await provider.resumeSubscription(
    sub.providerSubscriptionId
  );

  await syncSubscriptionSnapshot(
    db,
    ctx.organization.id,
    provider.name,
    snapshot
  );

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "billing.subscription_resumed",
    targetType: "subscription",
    targetId: sub.providerSubscriptionId,
  });

  revalidatePath(`/app/${ctx.organization.slug}/billing`);
  return { ok: true };
}

/**
 * Opens the Stripe Customer Portal for payment methods, tax IDs, and invoices.
 */
export async function openCustomerPortalAction(
  input: unknown,
  providerOverride?: BillingProvider
): Promise<CheckoutActionResult> {
  const parsed = orgBillingActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid organization." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "billing:manage"
  );
  const db = getDb();
  const env = getEnv();

  const [customerRow] = await db
    .select()
    .from(billingCustomers)
    .where(eq(billingCustomers.organizationId, ctx.organization.id))
    .limit(1);

  if (!customerRow) {
    return {
      ok: false,
      error: "No billing customer found. Subscribe to a paid plan first.",
    };
  }

  const provider = providerOverride ?? getBillingProvider();
  const portal = await provider.createPortalSession({
    customerId: customerRow.providerCustomerId,
    returnUrl: `${env.NEXT_PUBLIC_APP_URL}/app/${ctx.organization.slug}/billing`,
  });

  return { ok: true, url: portal.url };
}
