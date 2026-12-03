import Stripe from "stripe";
import { PLAN_CATALOG } from "../../features/billing/plans";
import { logger } from "../logger";

/**
 * Idempotently creates or retrieves Stripe test-mode products and monthly/yearly prices.
 * Run with: pnpm billing:seed
 */
async function seedStripePlans() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !secretKey.startsWith("sk_test_")) {
    throw new Error(
      "STRIPE_SECRET_KEY must be set to a Stripe test-mode key (sk_test_...)"
    );
  }

  const stripe = new Stripe(secretKey);
  const envOutput: Record<string, string> = {};

  for (const planKey of ["pro", "business"] as const) {
    const plan = PLAN_CATALOG[planKey];

    const existingProducts = await stripe.products.search({
      query: `metadata['planKey']:'${planKey}' AND active:'true'`,
    });

    const product =
      existingProducts.data[0] ??
      (await stripe.products.create({
        name: `LaunchKit ${plan.name}`,
        description: plan.description,
        metadata: { planKey },
      }));

    for (const interval of ["month", "year"] as const) {
      const lookupKey = `launchkit_${planKey}_${interval}`;
      const existingPrices = await stripe.prices.list({
        lookup_keys: [lookupKey],
        active: true,
        limit: 1,
      });

      const price =
        existingPrices.data[0] ??
        (await stripe.prices.create({
          product: product.id,
          currency: plan.currency,
          unit_amount: plan.pricesMinor[interval],
          recurring: { interval },
          lookup_key: lookupKey,
          metadata: { planKey, interval },
        }));

      const envVar = plan.priceIdEnvKeys[interval];
      if (envVar) {
        envOutput[envVar] = price.id;
      }
    }
  }

  logger.info("Stripe test products and prices synced", envOutput);
  console.log("\nAdd these to .env.local:\n");
  for (const [k, v] of Object.entries(envOutput)) {
    console.log(`${k}=${v}`);
  }
}

seedStripePlans()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error("Stripe seed failed", { error: err });
    process.exit(1);
  });
