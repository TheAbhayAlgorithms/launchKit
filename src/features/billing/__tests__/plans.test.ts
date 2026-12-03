import { describe, expect, it } from "vitest";
import {
  formatMinorCurrency,
  PLAN_CATALOG,
  resolvePlanPriceId,
} from "../plans";
import { startCheckoutSchema } from "../schemas";

describe("plan catalog", () => {
  it("stores prices in integer minor units with currency", () => {
    expect(PLAN_CATALOG.free.pricesMinor.month).toBe(0);
    expect(PLAN_CATALOG.pro.pricesMinor.month).toBe(1500);
    expect(PLAN_CATALOG.pro.pricesMinor.year).toBe(14400);
    expect(PLAN_CATALOG.business.pricesMinor.month).toBe(3500);
    expect(PLAN_CATALOG.pro.currency).toBe("usd");
  });

  it("formats minor currency cleanly", () => {
    expect(formatMinorCurrency(1500, "usd")).toBe("$15");
    expect(formatMinorCurrency(1550, "usd")).toBe("$15.50");
  });

  it("resolves configured price IDs and throws when missing", () => {
    const priceId = resolvePlanPriceId("pro", "month", {
      STRIPE_PRO_MONTHLY_PRICE_ID: "price_pro_mo",
    });
    expect(priceId).toBe("price_pro_mo");

    expect(() => resolvePlanPriceId("pro", "year", {})).toThrow(
      /STRIPE_PRO_YEARLY_PRICE_ID/
    );
  });

  it("rejects invalid plan keys in checkout schema", () => {
    const invalid = startCheckoutSchema.safeParse({
      organizationId: "11111111-1111-1111-1111-111111111111",
      planKey: "free",
      interval: "month",
    });
    expect(invalid.success).toBe(false);
  });
});
