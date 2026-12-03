import { hasPermission } from "@/features/organizations/permissions";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { getOrganizationBillingState } from "@/features/billing/queries";
import { getUsageSummary } from "@/features/billing/usage";
import { PLAN_CATALOG, type PlanKey } from "@/features/billing/plans";
import { BillingManagement } from "@/features/billing/components/billing-management";
import { UsageMeters } from "@/features/billing/components/usage-meters";

export default async function OrgBillingPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);
  const [
    { subscription, seatsUsed, hasCustomer, trialDaysLeft, invoices },
    meters,
  ] = await Promise.all([
    getOrganizationBillingState(ctx.organization.id),
    getUsageSummary(ctx.organization.id),
  ]);

  const currentPlanKey = (subscription?.planKey ?? "free") as PlanKey;
  const plan = PLAN_CATALOG[currentPlanKey] ?? PLAN_CATALOG.free;
  const canManage = hasPermission(ctx.membership.role, "billing:manage");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Subscription, seats, and invoices for {ctx.organization.name}.
        </p>
      </div>

      <section className="border-border bg-card rounded-lg border p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground text-xs">Current plan</p>
            <p className="mt-1 text-lg font-semibold">{plan.name}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Status</p>
            <p className="mt-1 text-lg font-semibold capitalize">
              {subscription?.status ?? "active"}
              {subscription?.cancelAtPeriodEnd ? " (canceling)" : ""}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Seats used</p>
            <p className="mt-1 text-lg font-semibold">
              {seatsUsed}
              {plan.seatRules.maxSeats ? ` / ${plan.seatRules.maxSeats}` : ""}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">
              {trialDaysLeft !== null ? "Trial remaining" : "Renewal date"}
            </p>
            <p className="mt-1 text-lg font-semibold">
              {trialDaysLeft !== null
                ? `${trialDaysLeft} day(s)`
                : subscription?.currentPeriodEnd
                  ? subscription.currentPeriodEnd.toLocaleDateString()
                  : "—"}
            </p>
          </div>
        </div>
      </section>

      <UsageMeters meters={meters} />

      <BillingManagement
        organizationId={ctx.organization.id}
        currentPlanKey={currentPlanKey}
        currentStatus={subscription?.status ?? "active"}
        hasPaidSubscription={Boolean(subscription?.providerSubscriptionId)}
        cancelAtPeriodEnd={Boolean(subscription?.cancelAtPeriodEnd)}
        canManage={canManage}
        hasCustomer={hasCustomer}
        invoices={invoices.map((inv) => ({
          id: inv.id,
          number: inv.number,
          status: inv.status,
          amountPaidMinor: inv.amountPaidMinor,
          currency: inv.currency,
          createdAt: inv.createdAt.toISOString(),
          hostedInvoiceUrl: inv.hostedInvoiceUrl,
        }))}
      />
    </div>
  );
}
