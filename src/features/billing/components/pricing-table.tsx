"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  formatMinorCurrency,
  PLAN_CATALOG,
  type BillingInterval,
  type PlanKey,
} from "../plans";

interface PricingTableProps {
  onSelectPlan?: (
    planKey: "pro" | "business",
    interval: BillingInterval
  ) => void;
  currentPlanKey?: PlanKey;
  busyPlan?: string | null;
}

export function PricingTable({
  onSelectPlan,
  currentPlanKey,
  busyPlan,
}: PricingTableProps) {
  const [interval, setInterval] = React.useState<BillingInterval>("month");
  const plans = [PLAN_CATALOG.free, PLAN_CATALOG.pro, PLAN_CATALOG.business];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-center gap-2">
        <Button
          type="button"
          variant={interval === "month" ? "default" : "outline"}
          size="sm"
          onClick={() => setInterval("month")}
        >
          Monthly
        </Button>
        <Button
          type="button"
          variant={interval === "year" ? "default" : "outline"}
          size="sm"
          onClick={() => setInterval("year")}
        >
          Yearly (2 months free)
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {plans.map((plan) => {
          const priceMinor = plan.pricesMinor[interval];
          const isCurrent = currentPlanKey === plan.id;

          return (
            <section
              key={plan.id}
              className="border-border bg-card text-card-foreground flex flex-col justify-between rounded-lg border p-6 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">{plan.name}</h2>
                  {plan.trialDays > 0 ? (
                    <span className="bg-secondary text-secondary-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
                      {plan.trialDays}-day trial
                    </span>
                  ) : null}
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {plan.description}
                </p>

                <div className="mt-5">
                  <span className="text-3xl font-bold">
                    {formatMinorCurrency(priceMinor, plan.currency)}
                  </span>
                  <span className="text-muted-foreground text-sm">
                    {plan.id === "free"
                      ? " / forever"
                      : ` / seat / ${interval}`}
                  </span>
                </div>

                <ul className="text-muted-foreground mt-6 space-y-2 text-sm">
                  <li>
                    Seats:{" "}
                    {plan.seatRules.maxSeats
                      ? `Up to ${plan.seatRules.maxSeats}`
                      : "Unlimited"}
                  </li>
                  <li>
                    Projects:{" "}
                    {plan.limits.projects === null
                      ? "Unlimited"
                      : plan.limits.projects}
                  </li>
                  <li>
                    API requests / mo:{" "}
                    {plan.limits.apiRequestsPerMonth.toLocaleString()}
                  </li>
                  <li>
                    API keys &amp; webhooks:{" "}
                    {plan.features.apiKeys ? "Yes" : "No"}
                  </li>
                  <li>
                    Audit CSV export:{" "}
                    {plan.features.auditLogExport ? "Yes" : "No"}
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                {plan.id === "free" ? (
                  onSelectPlan ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled
                    >
                      {isCurrent ? "Current plan" : "Default plan"}
                    </Button>
                  ) : (
                    <Link href="/sign-up" className="block">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                      >
                        Get started free
                      </Button>
                    </Link>
                  )
                ) : onSelectPlan ? (
                  <Button
                    type="button"
                    className="w-full"
                    disabled={isCurrent || busyPlan === plan.id}
                    onClick={() =>
                      onSelectPlan(plan.id as "pro" | "business", interval)
                    }
                  >
                    {isCurrent
                      ? "Current plan"
                      : busyPlan === plan.id
                        ? "Redirecting..."
                        : `Upgrade to ${plan.name}`}
                  </Button>
                ) : (
                  <Link href="/app" className="block">
                    <Button type="button" className="w-full">
                      Choose {plan.name}
                    </Button>
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
