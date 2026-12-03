import Stripe from "stripe";
import type {
  BillingProvider,
  CancelSubscriptionInput,
  CreateCheckoutInput,
  CreatePortalInput,
  EnsureCustomerInput,
  ProviderSubscriptionSnapshot,
  UpdateSubscriptionInput,
  VerifiedWebhookEvent,
} from "./provider";

function mapStripeStatus(
  status: Stripe.Subscription.Status
): ProviderSubscriptionSnapshot["status"] {
  switch (status) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
      return "canceled";
    default:
      return "incomplete";
  }
}

function toSnapshot(sub: Stripe.Subscription): ProviderSubscriptionSnapshot {
  const item = sub.items.data[0];
  const price = item?.price;
  const periodEndEpoch = item?.current_period_end ?? null;

  return {
    providerSubscriptionId: sub.id,
    providerCustomerId:
      typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    priceId: price?.id ?? "",
    status: mapStripeStatus(sub.status),
    quantity: item?.quantity ?? 1,
    unitAmountMinor: price?.unit_amount ?? 0,
    currency: price?.currency ?? "usd",
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    currentPeriodEnd: periodEndEpoch ? new Date(periodEndEpoch * 1000) : null,
    trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
  };
}

/**
 * Stripe implementation of the BillingProvider interface.
 */
export class StripeBillingProvider implements BillingProvider {
  readonly name = "stripe";
  private readonly stripe: Stripe;
  private readonly webhookSecret?: string;

  constructor(secretKey: string, webhookSecret?: string) {
    this.stripe = new Stripe(secretKey);
    this.webhookSecret = webhookSecret;
  }

  async ensureCustomer(input: EnsureCustomerInput): Promise<string> {
    const customer = await this.stripe.customers.create(
      {
        name: input.organizationName,
        email: input.email,
        metadata: { organizationId: input.organizationId },
      },
      { idempotencyKey: `customer:${input.organizationId}` }
    );
    return customer.id;
  }

  async createCheckoutSession(
    input: CreateCheckoutInput
  ): Promise<{ sessionId: string; url: string }> {
    const session = await this.stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer: input.customerId,
        line_items: [{ price: input.priceId, quantity: input.quantity }],
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        metadata: { organizationId: input.organizationId },
        subscription_data: {
          metadata: { organizationId: input.organizationId },
          ...(input.trialDays && input.trialDays > 0
            ? { trial_period_days: input.trialDays }
            : {}),
        },
      },
      { idempotencyKey: input.idempotencyKey }
    );

    if (!session.url) {
      throw new Error("Stripe Checkout session did not return a redirect URL");
    }

    return { sessionId: session.id, url: session.url };
  }

  async createPortalSession(
    input: CreatePortalInput
  ): Promise<{ url: string }> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: input.customerId,
      return_url: input.returnUrl,
    });
    return { url: session.url };
  }

  async updateSubscription(
    input: UpdateSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot> {
    const existing = await this.stripe.subscriptions.retrieve(
      input.providerSubscriptionId
    );
    const itemId = existing.items.data[0]?.id;
    if (!itemId) {
      throw new Error("Subscription has no line item to update");
    }

    const updated = await this.stripe.subscriptions.update(
      input.providerSubscriptionId,
      {
        items: [{ id: itemId, price: input.priceId, quantity: input.quantity }],
        proration_behavior: "create_prorations",
      }
    );

    return toSnapshot(updated);
  }

  async cancelSubscription(
    input: CancelSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot> {
    if (input.atPeriodEnd) {
      const updated = await this.stripe.subscriptions.update(
        input.providerSubscriptionId,
        { cancel_at_period_end: true }
      );
      return toSnapshot(updated);
    }

    const canceled = await this.stripe.subscriptions.cancel(
      input.providerSubscriptionId
    );
    return toSnapshot(canceled);
  }

  async fetchSubscription(
    providerSubscriptionId: string
  ): Promise<ProviderSubscriptionSnapshot> {
    const sub = await this.stripe.subscriptions.retrieve(
      providerSubscriptionId
    );
    return toSnapshot(sub);
  }

  verifyWebhook(rawBody: string, signature: string): VerifiedWebhookEvent {
    if (!this.webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
    }

    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.webhookSecret
    );

    return {
      eventId: event.id,
      type: event.type,
      payload: event.data.object as unknown as Record<string, unknown>,
    };
  }
}
