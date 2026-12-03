import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about LaunchKit.",
};

const FAQS = [
  {
    q: "How is tenant data isolated?",
    a: "Every tenant-owned table includes organization_id, and every server query filters by the organizationId resolved from a server-verified membership.",
  },
  {
    q: "Can I swap Stripe for another billing provider?",
    a: "Yes. All billing operations sit behind the BillingProvider interface in src/lib/billing/provider.ts, with no Stripe types leaked outside src/lib/billing/.",
  },
  {
    q: "How does the 14-day Pro trial work?",
    a: "Each organization can start a 14-day Pro trial once. Subscription state is synced exclusively from verified provider webhooks.",
  },
  {
    q: "What happens if a payment fails?",
    a: "The organization enters a grace period with a visible banner. After the grace period expires, paid features are restricted without deleting any customer data.",
  },
];

export default function FaqPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">
          Frequently Asked Questions
        </h1>
        <div className="mt-8 space-y-4">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="border-border bg-card rounded-lg border p-5"
            >
              <summary className="cursor-pointer font-medium">{item.q}</summary>
              <p className="text-muted-foreground mt-2 text-sm">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
