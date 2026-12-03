import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "@/components/marketing-shell";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "LaunchKit — Multi-tenant SaaS Starter",
  description:
    "Reusable Next.js 16.5 multi-tenant SaaS starter with Drizzle ORM, Better Auth, RBAC, and webhook-driven Stripe billing.",
};

const HIGHLIGHTS = [
  {
    title: "Multi-tenant RBAC",
    description:
      "Organizations, invitations, ownership transfer, and server-verified permission checks on every action.",
  },
  {
    title: "Authentication & 2FA",
    description:
      "Email/password verification, magic links, Google & GitHub OAuth, TOTP two-factor, and passkeys.",
  },
  {
    title: "Webhook-Synced Billing",
    description:
      "Provider-agnostic BillingProvider interface, seat sync, proration previews, and atomic usage quotas.",
  },
];

export default function MarketingHomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LaunchKit",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description:
      "Production-grade multi-tenant SaaS starter built with Next.js, Drizzle ORM, Better Auth, and Stripe.",
  };

  return (
    <MarketingShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
            Multi-tenant SaaS starter built for production.
          </h1>
          <p className="text-muted-foreground mt-4 text-base sm:text-lg">
            Ship authentication, organizations, RBAC, subscriptions, usage
            limits, and audit logging on a strict TypeScript and PostgreSQL
            foundation.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/sign-up">
              <Button type="button">Get started</Button>
            </Link>
            <Link href="/pricing">
              <Button type="button" variant="outline">
                View pricing
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3">
          {HIGHLIGHTS.map((item) => (
            <article
              key={item.title}
              className="border-border bg-card text-card-foreground rounded-lg border p-6"
            >
              <h2 className="text-base font-semibold">{item.title}</h2>
              <p className="text-muted-foreground mt-2 text-sm">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
