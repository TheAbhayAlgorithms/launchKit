import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";
import { PricingTable } from "@/features/billing/components/pricing-table";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Simple seat-based pricing. Start free with up to 3 seats or try Pro with a 14-day trial.",
};

export default function PublicPricingPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Simple, seat-based pricing
          </h1>
          <p className="text-muted-foreground mt-2">
            Start free with up to 3 seats. Upgrade anytime with a 14-day Pro
            trial.
          </p>
        </div>

        <PricingTable />
      </section>
    </MarketingShell>
  );
}
