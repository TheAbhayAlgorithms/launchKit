import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/db";
import { logger, withRequestId } from "@/lib/logger";
import { captureException } from "@/lib/error-tracking";
import { GET as healthGet } from "../health/route";
import { checkReadiness } from "../ready/route";

describe("health & readiness endpoints", () => {
  it("GET /api/health returns ok", async () => {
    const res = healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("ok");
  });

  it("checkReadiness returns 200 when DB succeeds and 503 when DB fails", async () => {
    const healthyDb = {
      execute: vi.fn().mockResolvedValue([]),
    } as unknown as Database;

    const okRes = await checkReadiness(healthyDb);
    expect(okRes.status).toBe(200);

    const brokenDb = {
      execute: vi.fn().mockRejectedValue(new Error("Connection refused")),
    } as unknown as Database;

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const failRes = await checkReadiness(brokenDb);
    expect(failRes.status).toBe(503);
    spy.mockRestore();
  });

  it("includes requestId in structured logs and captureException", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    withRequestId("req_trace_123", () => {
      logger.info("Request handled");
      captureException(new Error("Boom"), { route: "/api/test" });
    });

    expect(spy.mock.calls[0]?.[0]).toContain('"requestId":"req_trace_123"');
    expect(errSpy.mock.calls[0]?.[0]).toContain('"requestId":"req_trace_123"');

    spy.mockRestore();
    errSpy.mockRestore();
  });
});
