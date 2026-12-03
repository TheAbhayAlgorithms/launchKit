import { count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  billingCustomers,
  members,
  projects,
  subscriptions,
} from "@/db/schema";
import { getBillingProvider, type ProviderInvoiceSummary } from "@/lib/billing";
import { requirePermission } from "@/lib/org-guards";

/**
 * Loads the webhook-synced subscription, seat count, project usage, and invoices for an organization.
 */
export async function getOrganizationBillingState(organizationId: string) {
  await requirePermission(organizationId, "billing:read");
  const db = getDb();

  const [[sub], [seatCount], [projectCount], [customerRow]] = await Promise.all(
    [
      db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.organizationId, organizationId))
        .limit(1),
      db
        .select({ value: count() })
        .from(members)
        .where(eq(members.organizationId, organizationId)),
      db
        .select({ value: count() })
        .from(projects)
        .where(eq(projects.organizationId, organizationId)),
      db
        .select()
        .from(billingCustomers)
        .where(eq(billingCustomers.organizationId, organizationId))
        .limit(1),
    ]
  );

  let invoices: ProviderInvoiceSummary[] = [];
  if (customerRow && process.env.STRIPE_SECRET_KEY) {
    try {
      invoices = await getBillingProvider().listInvoices(
        customerRow.providerCustomerId
      );
    } catch {
      invoices = [];
    }
  }

  const trialDaysLeft =
    sub?.status === "trialing" && sub.trialEnd
      ? Math.max(
          0,
          Math.ceil(
            (sub.trialEnd.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          )
        )
      : null;

  return {
    subscription: sub ?? null,
    seatsUsed: seatCount?.value ?? 1,
    projectsUsed: projectCount?.value ?? 0,
    hasCustomer: Boolean(customerRow),
    trialDaysLeft,
    invoices,
  };
}
