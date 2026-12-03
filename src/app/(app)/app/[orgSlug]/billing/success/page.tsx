import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { getOrganizationBillingState } from "@/features/billing/queries";

export default async function BillingSuccessPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);
  const { subscription } = await getOrganizationBillingState(
    ctx.organization.id
  );

  const isSynced =
    subscription &&
    subscription.planKey !== "free" &&
    (subscription.status === "active" || subscription.status === "trialing");

  return (
    <div className="border-border bg-card text-card-foreground mx-auto max-w-lg rounded-lg border p-6">
      <h1 className="text-xl font-semibold">
        {isSynced ? "Subscription active" : "Confirming your subscription..."}
      </h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {isSynced
          ? `Your organization is now on the ${subscription.planKey} plan (${subscription.status}).`
          : "Checkout completed. Access is granted once the verified billing webhook updates your organization state."}
      </p>
      <div className="mt-6 flex gap-3">
        <Link href={`/app/${orgSlug}/billing`}>
          <Button type="button">
            {isSynced ? "View billing" : "Refresh status"}
          </Button>
        </Link>
        <Link href={`/app/${orgSlug}`}>
          <Button type="button" variant="outline">
            Back to overview
          </Button>
        </Link>
      </div>
    </div>
  );
}
