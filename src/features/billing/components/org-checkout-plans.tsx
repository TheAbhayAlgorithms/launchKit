"use client";

import * as React from "react";
import { startCheckoutAction } from "../actions";
import type { BillingInterval, PlanKey } from "../plans";
import { PricingTable } from "./pricing-table";

export function OrgCheckoutPlans({
  organizationId,
  currentPlanKey,
  canManage,
}: {
  organizationId: string;
  currentPlanKey: PlanKey;
  canManage: boolean;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null);

  async function onSelectPlan(
    planKey: "pro" | "business",
    interval: BillingInterval
  ) {
    if (!canManage) {
      setError("Only organization owners and admins can manage billing.");
      return;
    }

    setError(null);
    setBusyPlan(planKey);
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
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {error}
        </div>
      ) : null}

      <PricingTable
        onSelectPlan={onSelectPlan}
        currentPlanKey={currentPlanKey}
        busyPlan={busyPlan}
      />
    </div>
  );
}
