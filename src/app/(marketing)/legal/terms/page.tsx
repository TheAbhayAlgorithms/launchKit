import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Placeholder Terms of Service pending legal review.",
};

export default function TermsPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 sm:px-6">
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm font-medium">
          [PENDING LEGAL REVIEW] Placeholder Terms of Service — replace with
          counsel-approved terms before production launch.
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Terms of Service
        </h1>
        <p className="text-muted-foreground text-sm">
          These terms govern your use of the LaunchKit service, including
          organization workspaces, subscription billing, and API access.
        </p>
      </article>
    </MarketingShell>
  );
}
