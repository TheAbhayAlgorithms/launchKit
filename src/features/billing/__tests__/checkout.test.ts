import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BillingProvider } from "@/lib/billing";
import { AuthorizationError } from "@/lib/org-guards";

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

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve([]),
        }),
      }),
    }),
  }),
}));

import { startCheckoutAction } from "../actions";

describe("startCheckoutAction authorization & validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects users lacking billing:manage permission (negative authorization test)", async () => {
    mockRequirePermission.mockRejectedValueOnce(
      new AuthorizationError("Missing required permission: billing:manage")
    );

    const mockProvider = {} as BillingProvider;

    await expect(
      startCheckoutAction(
        {
          organizationId: "11111111-1111-1111-1111-111111111111",
          planKey: "pro",
          interval: "month",
        },
        mockProvider
      )
    ).rejects.toThrow(/billing:manage/);

    expect(mockRequirePermission).toHaveBeenCalledWith(
      "11111111-1111-1111-1111-111111111111",
      "billing:manage"
    );
  });

  it("rejects invalid planKey without hitting BillingProvider", async () => {
    const res = await startCheckoutAction({
      organizationId: "11111111-1111-1111-1111-111111111111",
      planKey: "enterprise-custom",
      interval: "month",
    });

    expect(res.ok).toBe(false);
    expect(mockRequirePermission).not.toHaveBeenCalled();
  });
});
