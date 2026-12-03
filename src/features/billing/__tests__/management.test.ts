import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BillingProvider } from "@/lib/billing";
import { AuthorizationError } from "@/lib/org-guards";

const ORG_ID = "11111111-1111-4111-8111-111111111111";

const mockRequirePermission = vi.fn();
vi.mock("@/lib/org-guards", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/org-guards")>(
      "@/lib/org-guards"
    );
  return {
    ...actual,
    requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
  };
});

vi.mock("@/lib/audit", () => ({
  writeAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockSubRow = {
  id: "sub_row_1",
  organizationId: ORG_ID,
  provider: "stripe",
  providerSubscriptionId: "sub_stripe_123",
  planKey: "pro",
  interval: "month",
  status: "active",
  seats: 2,
  unitAmountMinor: 1500,
  currency: "usd",
  cancelAtPeriodEnd: false,
  currentPeriodEnd: new Date(),
  trialEnd: null,
  gracePeriodEnd: null,
};

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve([mockSubRow]),
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        onConflictDoUpdate: () => Promise.resolve([]),
      }),
    }),
    update: () => ({
      set: () => ({
        where: () => Promise.resolve([]),
      }),
    }),
  }),
}));

import { cancelSubscriptionAction, resumeSubscriptionAction } from "../actions";
import { cancelOrganizationSubscriptionBeforeDelete } from "../seat-sync";

describe("billing management actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequirePermission.mockResolvedValue({
      user: { id: "user_1", email: "owner@acme.test" },
      organization: { id: ORG_ID, name: "Acme", slug: "acme" },
      membership: { id: "mem_1", role: "owner" },
    });
  });

  it("rejects cancelSubscriptionAction when user lacks billing:manage", async () => {
    mockRequirePermission.mockRejectedValueOnce(
      new AuthorizationError("Missing required permission: billing:manage")
    );

    await expect(
      cancelSubscriptionAction({ organizationId: ORG_ID })
    ).rejects.toThrow(/billing:manage/);
  });

  it("cancels at period end and resumes via BillingProvider", async () => {
    const cancelSubscription = vi.fn().mockResolvedValue({
      providerSubscriptionId: "sub_stripe_123",
      providerCustomerId: "cus_123",
      priceId: "price_pro_mo",
      status: "active",
      quantity: 2,
      unitAmountMinor: 1500,
      currency: "usd",
      cancelAtPeriodEnd: true,
      currentPeriodEnd: new Date(),
      trialEnd: null,
    });

    const resumeSubscription = vi.fn().mockResolvedValue({
      providerSubscriptionId: "sub_stripe_123",
      providerCustomerId: "cus_123",
      priceId: "price_pro_mo",
      status: "active",
      quantity: 2,
      unitAmountMinor: 1500,
      currency: "usd",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: new Date(),
      trialEnd: null,
    });

    const provider = {
      name: "stripe",
      cancelSubscription,
      resumeSubscription,
    } as unknown as BillingProvider;

    const cancelRes = await cancelSubscriptionAction(
      { organizationId: ORG_ID },
      provider
    );
    expect(cancelRes.ok).toBe(true);
    expect(cancelSubscription).toHaveBeenCalledWith({
      providerSubscriptionId: "sub_stripe_123",
      atPeriodEnd: true,
    });

    const resumeRes = await resumeSubscriptionAction(
      { organizationId: ORG_ID },
      provider
    );
    expect(resumeRes.ok).toBe(true);
    expect(resumeSubscription).toHaveBeenCalledWith("sub_stripe_123");
  });

  it("cancels active subscription immediately before deleting an organization", async () => {
    const cancelSubscription = vi.fn().mockResolvedValue({});
    const provider = {
      name: "stripe",
      cancelSubscription,
    } as unknown as BillingProvider;

    await cancelOrganizationSubscriptionBeforeDelete(ORG_ID, provider);

    expect(cancelSubscription).toHaveBeenCalledWith({
      providerSubscriptionId: "sub_stripe_123",
      atPeriodEnd: false,
    });
  });
});
