import { hasPermission } from "@/features/organizations/permissions";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { getOrganizationBillingState } from "@/features/billing/queries";
import { PLAN_CATALOG, type PlanKey } from "@/features/billing/plans";
import { OrgCheckoutPlans } from "@/features/billing/components/org-checkout-plans";

export default async function OrgBillingPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);
  const { subscription, seatsUsed } = await getOrganizationBillingState(
    ctx.organization.id
  );

  const currentPlanKey = (subscription?.planKey ?? "free") as PlanKey;
  const plan = PLAN_CATALOG[currentPlanKey] ?? PLAN_CATALOG.free;
  const canManage = hasPermission(ctx.membership.role, "billing:manage");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Subscription and seats for {ctx.organization.name}.
        </p>
      </div>

      <section className="border-border bg-card rounded-lg border p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-muted-foreground text-xs">Current plan</p>
            <p className="mt-1 text-lg font-semibold">{plan.name}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Status</p>
            <p className="mt-1 text-lg font-semibold capitalize">
              {subscription?.status ?? "active"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Seats used</p>
            <p className="mt-1 text-lg font-semibold">
              {seatsUsed}
              {plan.seatRules.maxSeats ? ` / ${plan.seatRules.maxSeats}` : ""}
            </p>
          </div>
        </div>
      </section>

      <OrgCheckoutPlans
        organizationId={ctx.organization.id}
        currentPlanKey={currentPlanKey}
        canManage={canManage}
      />
    </div>
  );
}
