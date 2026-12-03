import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthorizationError } from "@/lib/org-guards";
import { EntitlementError } from "@/features/billing/entitlements";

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

const mockCheckLimit = vi.fn();
vi.mock("@/features/billing/entitlements", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/billing/entitlements")
  >("@/features/billing/entitlements");
  return {
    ...actual,
    checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
  };
});

vi.mock("@/lib/audit", () => ({
  writeAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => Promise.resolve([{ value: 3 }]),
      }),
    }),
  }),
}));

import { createProjectAction } from "../actions";
import { listProjectsQuerySchema } from "../schemas";

describe("projects feature", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-members from creating projects (negative authorization test)", async () => {
    mockRequirePermission.mockRejectedValueOnce(
      new AuthorizationError("You do not have access to this organization.")
    );

    await expect(
      createProjectAction({
        organizationId: ORG_ID,
        name: "Unauthorized Project",
      })
    ).rejects.toThrow(/do not have access/);
  });

  it("blocks project creation when plan limit is reached", async () => {
    mockRequirePermission.mockResolvedValueOnce({
      user: { id: "user_1" },
      organization: { id: ORG_ID, slug: "acme" },
      membership: { id: "mem_1", role: "owner" },
    });
    mockCheckLimit.mockRejectedValueOnce(
      new EntitlementError(
        "You have reached the projects limit (3) for the free plan."
      )
    );

    const res = await createProjectAction({
      organizationId: ORG_ID,
      name: "Over Limit Project",
    });

    expect(res.ok).toBe(false);
    expect(res.error).toContain("projects limit (3)");
  });

  it("validates pagination and sort query defaults", () => {
    const parsed = listProjectsQuerySchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(10);
    expect(parsed.sort).toBe("newest");
  });
});
