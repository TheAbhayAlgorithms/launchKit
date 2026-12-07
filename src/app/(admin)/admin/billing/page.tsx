import { listSubscriptionsAndWebhooks } from "@/features/admin/queries";
import { formatMinorCurrency } from "@/features/billing/plans";
import { AdminWebhookReplayList } from "@/features/admin/components/admin-billing-client";

export default async function AdminBillingPage() {
  const { subscriptions, webhookEvents } = await listSubscriptionsAndWebhooks();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Subscriptions &amp; Webhooks
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Inspect tenant subscriptions and replay failed webhook events.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Subscriptions</h2>
        <ul className="divide-border border-border bg-card divide-y rounded-lg border">
          {subscriptions.map((sub) => (
            <li
              key={sub.id}
              className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"
            >
              <div>
                <p className="font-medium">
                  {sub.orgName}{" "}
                  <span className="text-muted-foreground text-xs">
                    /{sub.orgSlug}
                  </span>
                </p>
                <p className="text-muted-foreground text-xs">
                  Plan: {sub.planKey} ({sub.interval}) · Status: {sub.status} ·
                  Seats: {sub.seats}
                </p>
              </div>
              <span className="font-medium">
                {formatMinorCurrency(
                  sub.unitAmountMinor * sub.seats,
                  sub.currency
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Webhook Events</h2>
        <AdminWebhookReplayList
          events={webhookEvents.map((ev) => ({
            id: ev.id,
            providerEventId: ev.providerEventId,
            eventType: ev.eventType,
            status: ev.status,
            errorMessage: ev.errorMessage,
            createdAt: ev.createdAt.toISOString(),
          }))}
        />
      </section>
    </div>
  );
}
