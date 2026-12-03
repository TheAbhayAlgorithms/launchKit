export type PlanKey = "free" | "pro" | "business";
export type BillingInterval = "month" | "year";

export interface PlanDefinition {
  id: PlanKey;
  name: string;
  description: string;
  currency: "usd";
  /** Integer minor units (cents) per seat (or flat 0 for free). */
  pricesMinor: Record<BillingInterval, number>;
  /** Env var names holding provider price IDs for each interval. */
  priceIdEnvKeys: Record<BillingInterval, string | null>;
  trialDays: number;
  seatRules: {
    includedSeats: number;
    maxSeats: number | null;
    perSeat: boolean;
  };
  limits: {
    projects: number | null;
    apiRequestsPerMonth: number;
  };
  features: {
    apiKeys: boolean;
    outgoingWebhooks: boolean;
    auditLogExport: boolean;
    prioritySupport: boolean;
  };
}

/**
 * Single source of truth for subscription plans, pricing (minor units),
 * seat rules, limits, and feature flags.
 */
export const PLAN_CATALOG: Record<PlanKey, PlanDefinition> = {
  free: {
    id: "free",
    name: "Free",
    description: "For small teams getting started.",
    currency: "usd",
    pricesMinor: {
      month: 0,
      year: 0,
    },
    priceIdEnvKeys: {
      month: null,
      year: null,
    },
    trialDays: 0,
    seatRules: {
      includedSeats: 3,
      maxSeats: 3,
      perSeat: false,
    },
    limits: {
      projects: 3,
      apiRequestsPerMonth: 1_000,
    },
    features: {
      apiKeys: false,
      outgoingWebhooks: false,
      auditLogExport: false,
      prioritySupport: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    description: "For growing teams that need API access and higher limits.",
    currency: "usd",
    pricesMinor: {
      month: 1500, // $15.00 / seat / month
      year: 14400, // $144.00 / seat / year ($12/mo)
    },
    priceIdEnvKeys: {
      month: "STRIPE_PRO_MONTHLY_PRICE_ID",
      year: "STRIPE_PRO_YEARLY_PRICE_ID",
    },
    trialDays: 14,
    seatRules: {
      includedSeats: 1,
      maxSeats: 50,
      perSeat: true,
    },
    limits: {
      projects: 25,
      apiRequestsPerMonth: 50_000,
    },
    features: {
      apiKeys: true,
      outgoingWebhooks: true,
      auditLogExport: true,
      prioritySupport: false,
    },
  },
  business: {
    id: "business",
    name: "Business",
    description:
      "For scaling organizations with unlimited projects and priority support.",
    currency: "usd",
    pricesMinor: {
      month: 3500, // $35.00 / seat / month
      year: 33600, // $336.00 / seat / year ($28/mo)
    },
    priceIdEnvKeys: {
      month: "STRIPE_BUSINESS_MONTHLY_PRICE_ID",
      year: "STRIPE_BUSINESS_YEARLY_PRICE_ID",
    },
    trialDays: 0,
    seatRules: {
      includedSeats: 1,
      maxSeats: null,
      perSeat: true,
    },
    limits: {
      projects: null, // unlimited
      apiRequestsPerMonth: 500_000,
    },
    features: {
      apiKeys: true,
      outgoingWebhooks: true,
      auditLogExport: true,
      prioritySupport: true,
    },
  },
};

/**
 * Resolves the configured provider price ID for a paid plan and interval.
 */
export function resolvePlanPriceId(
  planKey: Exclude<PlanKey, "free">,
  interval: BillingInterval,
  env: Record<string, string | undefined> = process.env
): string {
  const envKey = PLAN_CATALOG[planKey].priceIdEnvKeys[interval];
  if (!envKey) {
    throw new Error(
      `No price ID env key configured for ${planKey}/${interval}`
    );
  }
  const priceId = env[envKey];
  if (!priceId) {
    throw new Error(
      `Missing ${envKey}. Run "pnpm billing:seed" to create test prices.`
    );
  }
  return priceId;
}

/**
 * Reverse-maps a provider price ID back to a planKey and billing interval.
 */
export function resolvePlanFromPriceId(
  priceId: string,
  env: Record<string, string | undefined> = process.env
): { planKey: Exclude<PlanKey, "free">; interval: BillingInterval } | null {
  for (const planKey of ["pro", "business"] as const) {
    for (const interval of ["month", "year"] as const) {
      const envKey = PLAN_CATALOG[planKey].priceIdEnvKeys[interval];
      if (envKey && env[envKey] === priceId) {
        return { planKey, interval };
      }
    }
  }
  return null;
}

/**
 * Formats an integer minor-unit amount (e.g. 1500, "usd") for display.
 */
export function formatMinorCurrency(
  amountMinor: number,
  currency: string
): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
  }).format(amountMinor / 100);
}
