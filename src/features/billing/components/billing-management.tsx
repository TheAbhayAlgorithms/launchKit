"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  cancelSubscriptionAction,
  changePlanAction,
  openCustomerPortalAction,
  previewPlanChangeAction,
  resumeSubscriptionAction,
  startCheckoutAction,
} from "../actions";
import {
  formatMinorCurrency,
  type BillingInterval,
  type PlanKey,
} from "../plans";
import { PricingTable } from "./pricing-table";

interface InvoiceRow {
  id: string;
  number: string | null;
  status: string | null;
  amountPaidMinor: number;
  currency: string;
  createdAt: string;
  hostedInvoiceUrl: string | null;
}

interface BillingManagementProps {
  organizationId: string;
  currentPlanKey: PlanKey;
  currentStatus: string;
  hasPaidSubscription: boolean;
  cancelAtPeriodEnd: boolean;
  canManage: boolean;
  hasCustomer: boolean;
  invoices: InvoiceRow[];
}

export function BillingManagement({
  organizationId,
  currentPlanKey,
  currentStatus,
  hasPaidSubscription,
  cancelAtPeriodEnd,
  canManage,
  hasCustomer,
  invoices,
}: BillingManagementProps) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);
  const [pendingChange, setPendingChange] = React.useState<{
    planKey: "pro" | "business";
    interval: BillingInterval;
    amountDueMinor: number;
    currency: string;
  } | null>(null);

  async function onSelectPlan(
    planKey: "pro" | "business",
    interval: BillingInterval
  ) {
    if (!canManage) {
      setError("Only organization owners and admins can manage billing.");
      return;
    }

    setError(null);
    setStatus(null);
    setBusyPlan(planKey);

    if (!hasPaidSubscription || currentStatus === "canceled") {
      const res = await startCheckoutAction({
        organizationId,
        planKey,
        interval,
      });
      setBusyPlan(null);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Unable to start checkout.");
        return;
      }
      window.location.assign(res.url);
      return;
    }

    const preview = await previewPlanChangeAction({
      organizationId,
      planKey,
      interval,
    });
    setBusyPlan(null);

    if (!preview.ok || !preview.data) {
      setError(preview.error ?? "Unable to preview plan change.");
      return;
    }

    setPendingChange({
      planKey,
      interval,
      amountDueMinor: preview.data.amountDueMinor,
      currency: preview.data.currency,
    });
  }

  async function confirmPlanChange() {
    if (!pendingChange) return;
    setError(null);
    setBusyPlan(pendingChange.planKey);
    const res = await changePlanAction({
      organizationId,
      planKey: pendingChange.planKey,
      interval: pendingChange.interval,
    });
    setBusyPlan(null);

    if (!res.ok) {
      setError(res.error ?? "Failed to update subscription.");
      return;
    }

    setPendingChange(null);
    setStatus("Subscription plan updated.");
    router.refresh();
  }

  async function onCancelOrResume() {
    setError(null);
    setStatus(null);
    const res = cancelAtPeriodEnd
      ? await resumeSubscriptionAction({ organizationId })
      : await cancelSubscriptionAction({ organizationId });

    if (!res.ok) {
      setError(res.error ?? "Failed to update cancellation status.");
      return;
    }

    setStatus(
      cancelAtPeriodEnd
        ? "Subscription resumed."
        : "Subscription scheduled to cancel at period end."
    );
    router.refresh();
  }

  async function onOpenPortal() {
    setError(null);
    const res = await openCustomerPortalAction({ organizationId });
    if (!res.ok || !res.url) {
      setError(res.error ?? "Unable to open billing portal.");
      return;
    }
    window.location.assign(res.url);
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {error}
        </div>
      ) : null}

      {status ? (
        <div
          role="status"
          className="border-border bg-muted text-foreground rounded-md border px-4 py-3 text-sm"
        >
          {status}
        </div>
      ) : null}

      {pendingChange ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-base font-semibold">Confirm plan change</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Switch to{" "}
            <strong className="text-foreground">{pendingChange.planKey}</strong>{" "}
            ({pendingChange.interval}ly). Estimated prorated amount due today:{" "}
            <strong className="text-foreground">
              {formatMinorCurrency(
                pendingChange.amountDueMinor,
                pendingChange.currency
              )}
            </strong>
            .
          </p>
          <div className="mt-4 flex gap-3">
            <Button type="button" onClick={confirmPlanChange}>
              Confirm change
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingChange(null)}
            >
              Cancel
            </Button>
          </div>
        </section>
      ) : null}

      {canManage && (hasPaidSubscription || hasCustomer) ? (
        <div className="flex flex-wrap gap-3">
          {hasCustomer ? (
            <Button type="button" variant="outline" onClick={onOpenPortal}>
              Manage payment methods &amp; tax IDs
            </Button>
          ) : null}
          {hasPaidSubscription && currentStatus !== "canceled" ? (
            <Button
              type="button"
              variant={cancelAtPeriodEnd ? "default" : "destructive"}
              onClick={onCancelOrResume}
            >
              {cancelAtPeriodEnd
                ? "Resume subscription"
                : "Cancel at period end"}
            </Button>
          ) : null}
        </div>
      ) : null}

      <PricingTable
        onSelectPlan={onSelectPlan}
        currentPlanKey={currentPlanKey}
        busyPlan={busyPlan}
      />

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Invoices</h2>
        {invoices.length === 0 ? (
          <p className="text-muted-foreground mt-2 text-sm">No invoices yet.</p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {invoices.map((inv) => (
              <li
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {inv.number ?? inv.id} ·{" "}
                    {formatMinorCurrency(inv.amountPaidMinor, inv.currency)}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {new Date(inv.createdAt).toLocaleDateString()} ·{" "}
                    {inv.status ?? "paid"}
                  </p>
                </div>
                {inv.hostedInvoiceUrl ? (
                  <a
                    href={inv.hostedInvoiceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium underline underline-offset-4"
                  >
                    View invoice
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
