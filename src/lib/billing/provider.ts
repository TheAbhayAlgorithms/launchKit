/**
 * Provider-agnostic billing interfaces. No Stripe types are permitted outside src/lib/billing/.
 */

export interface EnsureCustomerInput {
  organizationId: string;
  organizationName: string;
  email: string;
}

export interface CreateCheckoutInput {
  customerId: string;
  organizationId: string;
  priceId: string;
  quantity: number;
  trialDays?: number;
  successUrl: string;
  cancelUrl: string;
  idempotencyKey: string;
}

export interface CreatePortalInput {
  customerId: string;
  returnUrl: string;
}

export interface UpdateSubscriptionInput {
  providerSubscriptionId: string;
  priceId: string;
  quantity: number;
}

export interface CancelSubscriptionInput {
  providerSubscriptionId: string;
  atPeriodEnd: boolean;
}

export interface ProviderSubscriptionSnapshot {
  providerSubscriptionId: string;
  providerCustomerId: string;
  priceId: string;
  status: "trialing" | "active" | "past_due" | "canceled" | "incomplete";
  quantity: number;
  unitAmountMinor: number;
  currency: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  trialEnd: Date | null;
}

export interface VerifiedWebhookEvent {
  eventId: string;
  type: string;
  payload: Record<string, unknown>;
}

export interface BillingProvider {
  readonly name: string;
  ensureCustomer(input: EnsureCustomerInput): Promise<string>;
  createCheckoutSession(
    input: CreateCheckoutInput
  ): Promise<{ sessionId: string; url: string }>;
  createPortalSession(input: CreatePortalInput): Promise<{ url: string }>;
  updateSubscription(
    input: UpdateSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot>;
  cancelSubscription(
    input: CancelSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot>;
  fetchSubscription(
    providerSubscriptionId: string
  ): Promise<ProviderSubscriptionSnapshot>;
  verifyWebhook(rawBody: string, signature: string): VerifiedWebhookEvent;
}
