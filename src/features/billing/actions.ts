"use server";

import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { billingCustomers, members, subscriptions } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { getBillingProvider, type BillingProvider } from "@/lib/billing";
import { getEnv } from "@/lib/env";
import { requirePermission } from "@/lib/org-guards";
import { PLAN_CATALOG, resolvePlanPriceId } from "./plans";
import { startCheckoutSchema } from "./schemas";

export interface CheckoutActionResult {
  ok: boolean;
  error?: string;
  url?: string;
}

/**
 * Starts a Hosted Checkout session for the active organization.
 * Accepts optional providerOverride for unit testing.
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
        "This organization already has an active paid subscription. Use billing management to change plans.",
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

  // 14-day trial once per organization
  const alreadyTrialed = Boolean(existingSub?.trialEnd);
  const trialDays =
    !alreadyTrialed && plan.trialDays > 0 ? plan.trialDays : undefined;

  const baseUrl = env.NEXT_PUBLIC_APP_URL;
  // 5-minute idempotency window prevents duplicate sessions on rapid double-clicks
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
