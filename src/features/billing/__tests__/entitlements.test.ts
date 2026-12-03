import { describe, expect, it } from "vitest";
import { resolveEntitlements, type SubscriptionStatus } from "../entitlements";
import type { PlanKey } from "../plans";
import { computeWarningLevel } from "../usage";

const PLANS: PlanKey[] = ["free", "pro", "business"];
const STATUSES: SubscriptionStatus[] = [
  "trialing",
  "active",
  "past_due",
  "canceled",
  "incomplete",
];

describe("resolveEntitlements (table-driven across every plan and status)", () => {
  const now = new Date("2026-12-03T12:00:00.000Z");
  const futureGrace = new Date("2026-12-08T12:00:00.000Z");
  const pastGrace = new Date("2026-12-01T12:00:00.000Z");

  const matrix: Array<{
    plan: PlanKey;
    status: SubscriptionStatus;
    expectedPlan: PlanKey;
    expectedRestricted: boolean;
  }> = [];

  for (const plan of PLANS) {
    for (const status of STATUSES) {
      const expectedPlan =
        status === "active" || status === "trialing" || status === "past_due"
          ? plan
          : "free";
      const expectedRestricted =
        status === "canceled" || status === "incomplete";
      matrix.push({ plan, status, expectedPlan, expectedRestricted });
    }
  }

  it.each(matrix)(
    "plan=$plan status=$status (within grace) -> effective=$expectedPlan restricted=$expectedRestricted",
    ({ plan, status, expectedPlan, expectedRestricted }) => {
      const res = resolveEntitlements(
        plan,
        status,
        status === "past_due" ? futureGrace : null,
        [],
        now
      );

      expect(res.effectivePlanKey).toBe(expectedPlan);
      expect(res.isRestricted).toBe(expectedRestricted);
    }
  );

  it("downgrades past_due to free once grace period expires", () => {
    const res = resolveEntitlements("business", "past_due", pastGrace, [], now);
    expect(res.effectivePlanKey).toBe("free");
    expect(res.isRestricted).toBe(true);
    expect(res.features.apiKeys).toBe(false);
    expect(res.limits.projects).toBe(3);
  });

  it("applies active entitlement overrides and ignores expired overrides", () => {
    const res = resolveEntitlements(
      "free",
      "active",
      null,
      [
        { featureOrLimitKey: "apiKeys", value: true, expiresAt: futureGrace },
        { featureOrLimitKey: "projects", value: 100, expiresAt: null },
        {
          featureOrLimitKey: "prioritySupport",
          value: true,
          expiresAt: pastGrace,
        },
      ],
      now
    );

    expect(res.features.apiKeys).toBe(true);
    expect(res.limits.projects).toBe(100);
    expect(res.features.prioritySupport).toBe(false);
  });
});

describe("computeWarningLevel", () => {
  it("computes none, 80%, and 100% warning thresholds", () => {
    expect(computeWarningLevel(7, 10)).toBe("none");
    expect(computeWarningLevel(8, 10)).toBe("warning_80");
    expect(computeWarningLevel(10, 10)).toBe("limit_100");
    expect(computeWarningLevel(500, null)).toBe("none");
  });
});
