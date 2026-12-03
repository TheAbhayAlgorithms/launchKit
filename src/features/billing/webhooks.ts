import { and, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { billingCustomers, subscriptions, webhookEvents } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import type {
  BillingProvider,
  ProviderSubscriptionSnapshot,
  VerifiedWebhookEvent,
} from "@/lib/billing";
import { logger } from "@/lib/logger";
import { resolvePlanFromPriceId } from "./plans";

const GRACE_PERIOD_DAYS = 7;

const HANDLED_SUBSCRIPTION_EVENTS = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.trial_will_end",
  "invoice.paid",
  "invoice.payment_failed",
]);

function extractSubscriptionId(
  payload: Record<string, unknown>
): string | null {
  if (typeof payload.subscription === "string") {
    return payload.subscription;
  }
  if (typeof payload.id === "string" && payload.object === "subscription") {
    return payload.id;
  }
  return null;
}

function extractCustomerId(payload: Record<string, unknown>): string | null {
  if (typeof payload.customer === "string") {
    return payload.customer;
  }
  return null;
}

async function resolveOrganizationId(
  db: Database,
  providerName: string,
  providerCustomerId: string | null,
  payload: Record<string, unknown>
): Promise<string | null> {
  const metadata = payload.metadata as Record<string, unknown> | undefined;
  if (metadata && typeof metadata.organizationId === "string") {
    return metadata.organizationId;
  }

  if (providerCustomerId) {
    const [customer] = await db
      .select({ organizationId: billingCustomers.organizationId })
      .from(billingCustomers)
      .where(
        and(
          eq(billingCustomers.provider, providerName),
          eq(billingCustomers.providerCustomerId, providerCustomerId)
        )
      )
      .limit(1);

    if (customer) {
      return customer.organizationId;
    }
  }

  return null;
}

/**
 * Upserts the local subscription row from an authoritative provider snapshot.
 */
export async function syncSubscriptionSnapshot(
  db: Database,
  organizationId: string,
  providerName: string,
  snapshot: ProviderSubscriptionSnapshot,
  eventType?: string
): Promise<void> {
  const mapped = resolvePlanFromPriceId(snapshot.priceId);
  const planKey =
    snapshot.status === "canceled" ? "free" : (mapped?.planKey ?? "pro");
  const interval = mapped?.interval ?? "month";

  const [existing] = await db
    .select({ gracePeriodEnd: subscriptions.gracePeriodEnd })
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);

  let gracePeriodEnd: Date | null = existing?.gracePeriodEnd ?? null;
  if (snapshot.status === "active" || snapshot.status === "canceled") {
    gracePeriodEnd = null;
  } else if (
    eventType === "invoice.payment_failed" ||
    (snapshot.status === "past_due" && !gracePeriodEnd)
  ) {
    gracePeriodEnd = new Date(
      Date.now() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000
    );
  }

  await db
    .insert(subscriptions)
    .values({
      organizationId,
      provider: providerName,
      providerSubscriptionId: snapshot.providerSubscriptionId,
      planKey,
      interval,
      status: snapshot.status,
      seats: snapshot.quantity,
      unitAmountMinor: snapshot.unitAmountMinor,
      currency: snapshot.currency,
      cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
      currentPeriodEnd: snapshot.currentPeriodEnd,
      trialEnd: snapshot.trialEnd,
      gracePeriodEnd,
    })
    .onConflictDoUpdate({
      target: subscriptions.organizationId,
      set: {
        provider: providerName,
        providerSubscriptionId: snapshot.providerSubscriptionId,
        planKey,
        interval,
        status: snapshot.status,
        seats: snapshot.quantity,
        unitAmountMinor: snapshot.unitAmountMinor,
        currency: snapshot.currency,
        cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
        currentPeriodEnd: snapshot.currentPeriodEnd,
        trialEnd: snapshot.trialEnd,
        gracePeriodEnd,
      },
    });
}

async function handleVerifiedPayload(
  db: Database,
  event: VerifiedWebhookEvent,
  provider: BillingProvider
): Promise<void> {
  const customerId = extractCustomerId(event.payload);
  const organizationId = await resolveOrganizationId(
    db,
    provider.name,
    customerId,
    event.payload
  );

  if (HANDLED_SUBSCRIPTION_EVENTS.has(event.type)) {
    const subscriptionId = extractSubscriptionId(event.payload);
    if (subscriptionId && organizationId) {
      // Never trust event ordering: always fetch current authoritative state from provider
      const snapshot = await provider.fetchSubscription(subscriptionId);
      await syncSubscriptionSnapshot(
        db,
        organizationId,
        provider.name,
        snapshot,
        event.type
      );

      await writeAudit({
        organizationId,
        action: `billing.webhook.${event.type}`,
        targetType: "subscription",
        targetId: subscriptionId,
        metadata: { status: snapshot.status, planPriceId: snapshot.priceId },
      });
    }
    return;
  }

  if (
    event.type === "charge.refunded" ||
    event.type === "charge.dispute.created"
  ) {
    if (organizationId) {
      await writeAudit({
        organizationId,
        action: `billing.webhook.${event.type}`,
        targetType: "organization",
        targetId: organizationId,
        metadata: { eventId: event.eventId },
      });
    }
    logger.warn("Billing refund or dispute received", {
      eventType: event.type,
      eventId: event.eventId,
      organizationId,
    });
  }
}

/**
 * Processes a verified billing webhook event idempotently.
 * Records failures in `webhook_events` so admins can inspect and replay them.
 */
export async function processBillingWebhookEvent(
  event: VerifiedWebhookEvent,
  provider: BillingProvider,
  dbOverride?: Database
): Promise<{ status: "processed" | "duplicate" | "failed"; error?: string }> {
  const db = dbOverride ?? getDb();

  await db
    .insert(webhookEvents)
    .values({
      provider: provider.name,
      providerEventId: event.eventId,
      eventType: event.type,
      status: "pending",
      payload: event.payload,
    })
    .onConflictDoNothing({
      target: [webhookEvents.provider, webhookEvents.providerEventId],
    });

  const [record] = await db
    .select()
    .from(webhookEvents)
    .where(
      and(
        eq(webhookEvents.provider, provider.name),
        eq(webhookEvents.providerEventId, event.eventId)
      )
    )
    .limit(1);

  if (!record) {
    throw new Error("Failed to persist webhook event record");
  }

  if (record.status === "processed") {
    return { status: "duplicate" };
  }

  try {
    await handleVerifiedPayload(db, event, provider);

    await db
      .update(webhookEvents)
      .set({
        status: "processed",
        errorMessage: null,
        processedAt: new Date(),
      })
      .where(eq(webhookEvents.id, record.id));

    return { status: "processed" };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown webhook error";
    logger.error("Billing webhook processing failed", {
      eventId: event.eventId,
      eventType: event.type,
      error: message,
    });

    await db
      .update(webhookEvents)
      .set({
        status: "failed",
        errorMessage: message,
      })
      .where(eq(webhookEvents.id, record.id));

    return { status: "failed", error: message };
  }
}

/**
 * Replays a failed webhook event by its internal `webhook_events.id`.
 */
export async function replayWebhookEvent(
  webhookEventId: string,
  provider: BillingProvider,
  dbOverride?: Database
) {
  const db = dbOverride ?? getDb();
  const [record] = await db
    .select()
    .from(webhookEvents)
    .where(eq(webhookEvents.id, webhookEventId))
    .limit(1);

  if (!record) {
    throw new Error("Webhook event not found");
  }

  return processBillingWebhookEvent(
    {
      eventId: record.providerEventId,
      type: record.eventType,
      payload: record.payload,
    },
    provider,
    db
  );
}

/**
 * Reconciles local paid subscriptions against authoritative provider state to repair drift.
 */
export async function reconcileBillingDrift(
  provider: BillingProvider,
  dbOverride?: Database
): Promise<{ checked: number; repaired: number; errors: number }> {
  const db = dbOverride ?? getDb();
  const rows = await db
    .select()
    .from(subscriptions)
    .where(
      inArray(subscriptions.status, [
        "trialing",
        "active",
        "past_due",
        "incomplete",
      ])
    );

  let checked = 0;
  let repaired = 0;
  let errors = 0;

  for (const row of rows) {
    if (!row.providerSubscriptionId) {
      continue;
    }
    checked += 1;
    try {
      const snapshot = await provider.fetchSubscription(
        row.providerSubscriptionId
      );
      await syncSubscriptionSnapshot(
        db,
        row.organizationId,
        provider.name,
        snapshot
      );
      repaired += 1;
    } catch (err) {
      errors += 1;
      logger.error("Reconciliation failed for subscription", {
        organizationId: row.organizationId,
        providerSubscriptionId: row.providerSubscriptionId,
        error: err,
      });
    }
  }

  return { checked, repaired, errors };
}
