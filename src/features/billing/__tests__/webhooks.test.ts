import { describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { organizations, subscriptions, webhookEvents } from "@/db/schema";
import { runSeed } from "@/db/seed";
import type { BillingProvider } from "@/lib/billing";
import { handleBillingWebhookRequest } from "@/app/api/webhooks/billing/route";
import { processBillingWebhookEvent, replayWebhookEvent } from "../webhooks";

const hasDatabase = Boolean(process.env.DATABASE_URL);

function makeMockRequest(body: string, signature?: string): NextRequest {
  const headers = new Headers();
  if (signature) {
    headers.set("stripe-signature", signature);
  }
  return {
    headers,
    text: async () => body,
  } as unknown as NextRequest;
}

describe("billing webhook route signature verification", () => {
  it("returns 400 when stripe-signature header is missing", async () => {
    const res = await handleBillingWebhookRequest(
      makeMockRequest("{}"),
      {} as BillingProvider
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when signature verification throws", async () => {
    const provider = {
      name: "stripe",
      verifyWebhook: () => {
        throw new Error("Invalid signature");
      },
    } as unknown as BillingProvider;

    const res = await handleBillingWebhookRequest(
      makeMockRequest("{}", "bad_sig"),
      provider
    );
    expect(res.status).toBe(400);
  });
});

describe.skipIf(!hasDatabase)(
  "billing webhook processing (PostgreSQL integration)",
  () => {
    it("handles duplicate, out-of-order, and failure + replay cleanly", async () => {
      await runSeed();
      const db = getDb();

      const [acme] = await db
        .select()
        .from(organizations)
        .where(eq(organizations.slug, "acme"))
        .limit(1);
      expect(acme).toBeDefined();

      const uniqueSuffix = Date.now();
      const evtDup = `evt_dup_${uniqueSuffix}`;
      const evtObo = `evt_obo_${uniqueSuffix}`;
      const evtFail = `evt_fail_${uniqueSuffix}`;

      const fetchSubscription = vi.fn().mockResolvedValue({
        providerSubscriptionId: `sub_${uniqueSuffix}`,
        providerCustomerId: `cus_${uniqueSuffix}`,
        priceId: "price_pro_mo",
        status: "active",
        quantity: 3,
        unitAmountMinor: 1500,
        currency: "usd",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: new Date(Date.now() + 86_400_000),
        trialEnd: null,
      });

      const provider = {
        name: "stripe",
        fetchSubscription,
      } as unknown as BillingProvider;

      // 1. Duplicate event delivery: processed once, second call is a no-op
      const first = await processBillingWebhookEvent(
        {
          eventId: evtDup,
          type: "customer.subscription.updated",
          payload: {
            id: `sub_${uniqueSuffix}`,
            object: "subscription",
            customer: `cus_${uniqueSuffix}`,
            metadata: { organizationId: acme!.id },
          },
        },
        provider,
        db
      );
      expect(first.status).toBe("processed");
      expect(fetchSubscription).toHaveBeenCalledTimes(1);

      const second = await processBillingWebhookEvent(
        {
          eventId: evtDup,
          type: "customer.subscription.updated",
          payload: {
            id: `sub_${uniqueSuffix}`,
            object: "subscription",
            customer: `cus_${uniqueSuffix}`,
            metadata: { organizationId: acme!.id },
          },
        },
        provider,
        db
      );
      expect(second.status).toBe("duplicate");
      expect(fetchSubscription).toHaveBeenCalledTimes(1);

      // 2. Out-of-order event: even if payload looks stale, authoritative fetchSubscription wins
      const obo = await processBillingWebhookEvent(
        {
          eventId: evtObo,
          type: "customer.subscription.created",
          payload: {
            id: `sub_${uniqueSuffix}`,
            object: "subscription",
            status: "incomplete",
            metadata: { organizationId: acme!.id },
          },
        },
        provider,
        db
      );
      expect(obo.status).toBe("processed");

      const [subRow] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.organizationId, acme!.id))
        .limit(1);
      expect(subRow?.status).toBe("active");

      // 3. Handler failure records "failed" status and can be replayed
      fetchSubscription.mockRejectedValueOnce(new Error("Stripe 503"));
      const failed = await processBillingWebhookEvent(
        {
          eventId: evtFail,
          type: "invoice.paid",
          payload: {
            subscription: `sub_${uniqueSuffix}`,
            metadata: { organizationId: acme!.id },
          },
        },
        provider,
        db
      );
      expect(failed.status).toBe("failed");

      const [failedRow] = await db
        .select()
        .from(webhookEvents)
        .where(eq(webhookEvents.providerEventId, evtFail))
        .limit(1);
      expect(failedRow?.status).toBe("failed");
      expect(failedRow?.errorMessage).toContain("Stripe 503");

      const replayed = await replayWebhookEvent(failedRow!.id, provider, db);
      expect(replayed.status).toBe("processed");

      // Cleanup test webhook rows & reset acme subscription to free
      for (const eid of [evtDup, evtObo, evtFail]) {
        await db
          .delete(webhookEvents)
          .where(eq(webhookEvents.providerEventId, eid));
      }
      await db
        .update(subscriptions)
        .set({
          planKey: "free",
          status: "active",
          providerSubscriptionId: null,
          unitAmountMinor: 0,
        })
        .where(eq(subscriptions.organizationId, acme!.id));
    });
  }
);
