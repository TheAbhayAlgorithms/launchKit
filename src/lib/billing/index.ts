import { getEnv } from "@/lib/env";
import type { BillingProvider } from "./provider";
import { StripeBillingProvider } from "./stripe-provider";

export type * from "./provider";

let cachedProvider: BillingProvider | null = null;

/**
 * Returns the configured BillingProvider instance (Stripe test mode by default).
 */
export function getBillingProvider(): BillingProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const env = getEnv();
  if (!env.STRIPE_SECRET_KEY) {
    throw new Error(
      "STRIPE_SECRET_KEY is not configured. Set a Stripe test-mode key in .env.local."
    );
  }

  cachedProvider = new StripeBillingProvider(
    env.STRIPE_SECRET_KEY,
    env.STRIPE_WEBHOOK_SECRET
  );
  return cachedProvider;
}
