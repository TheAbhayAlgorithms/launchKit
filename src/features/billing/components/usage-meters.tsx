import type { UsageMeterItem } from "../usage";

export function UsageMeters({ meters }: { meters: UsageMeterItem[] }) {
  return (
    <section className="border-border bg-card rounded-lg border p-6">
      <h2 className="text-lg font-semibold">Usage &amp; Quotas</h2>
      <div className="mt-4 space-y-4">
        {meters.map((meter) => {
          const pct =
            meter.limit && meter.limit > 0
              ? Math.min(100, Math.round((meter.used / meter.limit) * 100))
              : 0;

          return (
            <div key={meter.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{meter.label}</span>
                <span className="text-muted-foreground">
                  {meter.used.toLocaleString()} /{" "}
                  {meter.limit === null
                    ? "Unlimited"
                    : meter.limit.toLocaleString()}
                </span>
              </div>

              {meter.limit !== null ? (
                <div className="bg-secondary h-2 w-full overflow-hidden rounded-full">
                  <div
                    className={`h-full transition-all ${
                      meter.warning === "limit_100"
                        ? "bg-destructive"
                        : meter.warning === "warning_80"
                          ? "bg-amber-500"
                          : "bg-primary"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              ) : null}

              {meter.warning === "limit_100" ? (
                <p className="text-destructive text-xs font-medium">
                  Limit reached (100%). Upgrade your plan to increase this
                  quota.
                </p>
              ) : meter.warning === "warning_80" ? (
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Approaching limit ({pct}%). Consider upgrading your plan soon.
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
