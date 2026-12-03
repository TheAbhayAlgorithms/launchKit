import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Changelog",
  description: "Release history and platform updates for LaunchKit.",
};

const RELEASES = [
  {
    date: "2026-12-03",
    title: "Modules 1–9: Core, Auth, Organizations, Billing & Dashboard",
    items: [
      "Next.js 16.5 App Router foundation with Zod env validation and structured logging",
      "Drizzle ORM PostgreSQL schema with tenant-scoped access helpers",
      "Better Auth with email verification, OAuth, TOTP 2FA, passkeys, and rate limits",
      "Organization workspaces, RBAC permission matrix, and invitation workflows",
      "Stripe test-mode BillingProvider, idempotent webhooks, seat sync, and atomic usage quotas",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Changelog</h1>
        <div className="mt-8 space-y-6">
          {RELEASES.map((release) => (
            <article
              key={release.title}
              className="border-border bg-card rounded-lg border p-6"
            >
              <p className="text-muted-foreground text-xs">{release.date}</p>
              <h2 className="mt-1 text-lg font-semibold">{release.title}</h2>
              <ul className="text-muted-foreground mt-3 space-y-1.5 text-sm">
                {release.items.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
