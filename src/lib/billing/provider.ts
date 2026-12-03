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

export interface ProrationPreviewInput {
  customerId: string;
  providerSubscriptionId: string;
  newPriceId: string;
  quantity: number;
}

export interface ProrationPreviewResult {
  amountDueMinor: number;
  currency: string;
  prorationDate: Date;
}

export interface ProviderInvoiceSummary {
  id: string;
  number: string | null;
  status: string | null;
  amountPaidMinor: number;
  currency: string;
  createdAt: Date;
  hostedInvoiceUrl: string | null;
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
  previewProration(
    input: ProrationPreviewInput
  ): Promise<ProrationPreviewResult>;
  updateSubscription(
    input: UpdateSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot>;
  updateSeats(
    providerSubscriptionId: string,
    quantity: number
  ): Promise<ProviderSubscriptionSnapshot>;
  cancelSubscription(
    input: CancelSubscriptionInput
  ): Promise<ProviderSubscriptionSnapshot>;
  resumeSubscription(
    providerSubscriptionId: string
  ): Promise<ProviderSubscriptionSnapshot>;
  fetchSubscription(
    providerSubscriptionId: string
  ): Promise<ProviderSubscriptionSnapshot>;
  listInvoices(customerId: string): Promise<ProviderInvoiceSummary[]>;
  verifyWebhook(rawBody: string, signature: string): VerifiedWebhookEvent;
}
