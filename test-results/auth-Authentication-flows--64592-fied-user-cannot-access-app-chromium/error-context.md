# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> Authentication flows >> sign-up API creates user and unverified user cannot access /app
- Location: e2e/auth.spec.ts:34:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  |
  3  | test.describe("Authentication flows", () => {
  4  |   test("protected routes reject anonymous requests", async ({ page }) => {
  5  |     await page.goto("/app");
  6  |     await expect(page).toHaveURL(/\/sign-in/);
  7  |
  8  |     await page.goto("/app/account/security");
  9  |     await expect(page).toHaveURL(/\/sign-in/);
  10 |   });
  11 |
  12 |   test("sign-up, sign-in, forgot-password, and two-factor pages render cleanly", async ({
  13 |     page,
  14 |   }) => {
  15 |     await page.goto("/sign-up");
  16 |     await expect(
  17 |       page.getByRole("heading", { name: "Create account" })
  18 |     ).toBeVisible();
  19 |
  20 |     await page.goto("/sign-in");
  21 |     await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  22 |
  23 |     await page.goto("/forgot-password");
  24 |     await expect(
  25 |       page.getByRole("heading", { name: "Forgot password" })
  26 |     ).toBeVisible();
  27 |
  28 |     await page.goto("/two-factor");
  29 |     await expect(
  30 |       page.getByRole("heading", { name: "Two-factor verification" })
  31 |     ).toBeVisible();
  32 |   });
  33 |
  34 |   test("sign-up API creates user and unverified user cannot access /app", async ({
  35 |     request,
  36 |     page,
  37 |   }) => {
  38 |     const email = `e2e-${Date.now()}@example.com`;
  39 |     const res = await request.post("/api/auth/sign-up/email", {
  40 |       data: {
  41 |         name: "E2E User",
  42 |         email,
  43 |         password: "StrongPassword123!",
  44 |       },
  45 |     });
> 46 |     expect(res.ok()).toBe(true);
     |                      ^ Error: expect(received).toBe(expected) // Object.is equality
  47 |
  48 |     // Anonymous / unverified browser cannot reach /app
  49 |     await page.goto("/app");
  50 |     await expect(page).toHaveURL(/\/sign-in/);
  51 |   });
  52 | });
  53 |
```
