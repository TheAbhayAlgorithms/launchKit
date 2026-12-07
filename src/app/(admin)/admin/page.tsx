import { getAdminMetrics } from "@/features/admin/queries";
import { formatMinorCurrency } from "@/features/billing/plans";

export default async function AdminMetricsPage() {
  const metrics = await getAdminMetrics();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Platform Metrics
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Live signups, subscriptions, MRR per currency, and churn.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Signups (last 30d)</p>
          <p className="mt-1 text-2xl font-semibold">
            {metrics.signupsLast30Days}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {metrics.totalUsers} total users
          </p>
        </div>

        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Active subscriptions</p>
          <p className="mt-1 text-2xl font-semibold">
            {metrics.activeSubscriptions}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {metrics.trialingSubscriptions} trialing
          </p>
        </div>

        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">Churned (canceled)</p>
          <p className="mt-1 text-2xl font-semibold">
            {metrics.canceledSubscriptions}
          </p>
        </div>

        <div className="border-border bg-card rounded-lg border p-5">
          <p className="text-muted-foreground text-xs">MRR per currency</p>
          {metrics.mrrByCurrency.length === 0 ? (
            <p className="mt-1 text-2xl font-semibold">$0</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {metrics.mrrByCurrency.map((row) => (
                <li key={row.currency} className="text-xl font-semibold">
                  {formatMinorCurrency(row.mrrMinor, row.currency)}{" "}
                  <span className="text-muted-foreground text-xs uppercase">
                    {row.currency}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
