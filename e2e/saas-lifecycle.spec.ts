import { expect, test } from "@playwright/test";

test.describe("SaaS observability & public API discovery", () => {
  test("health endpoint and OpenAPI spec respond with expected payloads", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const healthBody = (await health.json()) as { status: string };
    expect(healthBody.status).toBe("ok");
    expect(health.headers()["x-request-id"]).toBeTruthy();

    const openapi = await request.get("/api/v1/openapi.json");
    expect(openapi.status()).toBe(200);
    const spec = (await openapi.json()) as { openapi: string };
    expect(spec.openapi).toBe("3.1.0");
  });

  test("marketing pages and legal placeholders render cleanly", async ({
    page,
  }) => {
    for (const path of ["/", "/features", "/pricing", "/faq", "/blog"]) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }

    await page.goto("/legal/terms");
    await expect(page.getByText(/PENDING LEGAL REVIEW/i)).toBeVisible();
  });
});
