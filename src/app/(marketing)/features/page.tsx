import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore authentication, multi-tenant RBAC, billing, and entitlement enforcement in LaunchKit.",
};

const FEATURE_GROUPS = [
  {
    name: "Authentication & Account Security",
    items: [
      "Email/password sign-up with mandatory email verification",
      "Magic links, password reset, and Google/GitHub OAuth",
      "TOTP two-factor authentication with backup codes and passkeys",
      "Active session listing, single-session revoke, and sign out everywhere",
    ],
  },
  {
    name: "Organizations & RBAC",
    items: [
      "Multi-org membership with active workspace switcher",
      "Email invitations with role assignment, expiry, resend, and revoke",
      "Canonical permission matrix enforced server-side on every action",
      "Ownership transfer and typed-confirmation organization deletion",
    ],
  },
  {
    name: "Billing & Entitlements",
    items: [
      "Provider-agnostic BillingProvider with Stripe test-mode adapter",
      "Idempotent webhook processing and drift reconciliation",
      "Upgrade/downgrade/interval switch with proration preview",
      "Atomic PostgreSQL usage counters preventing race conditions",
    ],
  },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Features</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Everything included in the LaunchKit multi-tenant starter.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {FEATURE_GROUPS.map((group) => (
            <section
              key={group.name}
              className="border-border bg-card rounded-lg border p-6"
            >
              <h2 className="text-base font-semibold">{group.name}</h2>
              <ul className="text-muted-foreground mt-4 space-y-2 text-sm">
                {group.items.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
