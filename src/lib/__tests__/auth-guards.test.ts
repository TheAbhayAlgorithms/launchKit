import { describe, expect, it } from "vitest";
import { getSafeRedirectUrl } from "../auth-guards";

describe("getSafeRedirectUrl", () => {
  it("allows known internal app paths", () => {
    expect(getSafeRedirectUrl("/app")).toBe("/app");
    expect(getSafeRedirectUrl("/app/acme/billing")).toBe("/app/acme/billing");
    expect(getSafeRedirectUrl("/onboarding")).toBe("/onboarding");
    expect(getSafeRedirectUrl("/invite/token-123")).toBe("/invite/token-123");
  });

  it("rejects open redirects and non-allow-listed paths", () => {
    expect(getSafeRedirectUrl("https://evil.com")).toBe("/app");
    expect(getSafeRedirectUrl("//evil.com")).toBe("/app");
    expect(getSafeRedirectUrl("/\\evil.com")).toBe("/app");
    expect(getSafeRedirectUrl("/unknown-route")).toBe("/app");
    expect(getSafeRedirectUrl(null)).toBe("/app");
  });
});
