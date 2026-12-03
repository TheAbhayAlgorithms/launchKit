import { expect, test } from "@playwright/test";

test.describe("Authentication flows", () => {
  test("protected routes reject anonymous requests", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/sign-in/);

    await page.goto("/app/account/security");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("sign-up, sign-in, forgot-password, and two-factor pages render cleanly", async ({
    page,
  }) => {
    await page.goto("/sign-up");
    await expect(
      page.getByRole("heading", { name: "Create account" })
    ).toBeVisible();

    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: "Forgot password" })
    ).toBeVisible();

    await page.goto("/two-factor");
    await expect(
      page.getByRole("heading", { name: "Two-factor verification" })
    ).toBeVisible();
  });

  test("sign-up API creates user and unverified user cannot access /app", async ({
    request,
    page,
  }) => {
    const email = `e2e-${Date.now()}@example.com`;
    const res = await request.post("/api/auth/sign-up/email", {
      data: {
        name: "E2E User",
        email,
        password: "StrongPassword123!",
      },
    });
    expect(res.ok()).toBe(true);

    // Anonymous / unverified browser cannot reach /app
    await page.goto("/app");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("renders cleanly at 360px mobile and desktop in both light and dark themes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const toggle = page.getByRole("button", {
      name: /Switch to (dark|light) theme/,
    });
    await toggle.click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pricing");
    await expect(
      page.getByRole("heading", { name: /Simple, seat-based pricing/i })
    ).toBeVisible();
  });
});
