import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Placeholder Privacy Policy pending legal review.",
};

export default function PrivacyPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 sm:px-6">
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-medium">
          [PENDING LEGAL REVIEW] Placeholder Privacy Policy — replace with
          counsel-approved policy before production launch.
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-muted-foreground text-sm">
          This policy describes how account, organization, billing, and audit
          metadata are collected, stored, exported, and deleted upon account
          removal.
        </p>
      </article>
    </MarketingShell>
  );
}
