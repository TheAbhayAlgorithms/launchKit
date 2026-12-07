import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetEnv,
  mockProcessEmailOutboxJobs,
  mockProcessOutgoingWebhookJobs,
  mockReconcileBillingDrift,
  mockPurgeExpiredAuditLogs,
  mockGetBillingProvider,
} = vi.hoisted(() => ({
  mockGetEnv: vi.fn(),
  mockProcessEmailOutboxJobs: vi.fn(),
  mockProcessOutgoingWebhookJobs: vi.fn(),
  mockReconcileBillingDrift: vi.fn(),
  mockPurgeExpiredAuditLogs: vi.fn(),
  mockGetBillingProvider: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  getEnv: mockGetEnv,
}));

vi.mock("@/features/notifications/outbox", () => ({
  processEmailOutboxJobs: mockProcessEmailOutboxJobs,
}));

vi.mock("@/features/api-keys/webhooks", () => ({
  processOutgoingWebhookJobs: mockProcessOutgoingWebhookJobs,
}));

vi.mock("@/features/billing/webhooks", () => ({
  reconcileBillingDrift: mockReconcileBillingDrift,
}));

vi.mock("@/features/audit-log/retention", () => ({
  purgeExpiredAuditLogs: mockPurgeExpiredAuditLogs,
}));

vi.mock("@/lib/billing", () => ({
  getBillingProvider: mockGetBillingProvider,
}));

import { GET as jobsGet, POST as jobsPost } from "../cron/jobs/route";
import {
  GET as reconcileGet,
  POST as reconcilePost,
} from "../cron/reconcile/route";

describe("cron endpoints (Vercel GET & manual POST)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetEnv.mockReturnValue({ CRON_SECRET: "test-cron-secret-123" });
    mockProcessEmailOutboxJobs.mockResolvedValue({ processed: 2 });
    mockProcessOutgoingWebhookJobs.mockResolvedValue({ processed: 1 });
    mockReconcileBillingDrift.mockResolvedValue({ checked: 3 });
    mockPurgeExpiredAuditLogs.mockResolvedValue({ deleted: 0 });
    mockGetBillingProvider.mockReturnValue({});
  });

  it("rejects unauthorized GET and POST requests to /api/cron/jobs", async () => {
    const reqGet = new NextRequest("http://localhost:3000/api/cron/jobs", {
      method: "GET",
      headers: { authorization: "Bearer wrong-secret" },
    });
    const resGet = await jobsGet(reqGet);
    expect(resGet.status).toBe(401);

    const reqPost = new NextRequest("http://localhost:3000/api/cron/jobs", {
      method: "POST",
    });
    const resPost = await jobsPost(reqPost);
    expect(resPost.status).toBe(401);
  });

  it("allows authorized GET (Vercel Cron) and POST on /api/cron/jobs", async () => {
    const reqGet = new NextRequest("http://localhost:3000/api/cron/jobs", {
      method: "GET",
      headers: { authorization: "Bearer test-cron-secret-123" },
    });
    const resGet = await jobsGet(reqGet);
    expect(resGet.status).toBe(200);
    expect(await resGet.json()).toEqual({
      ok: true,
      email: { processed: 2 },
      webhooks: { processed: 1 },
    });

    const reqPost = new NextRequest("http://localhost:3000/api/cron/jobs", {
      method: "POST",
      headers: { authorization: "Bearer test-cron-secret-123" },
    });
    const resPost = await jobsPost(reqPost);
    expect(resPost.status).toBe(200);
  });

  it("rejects unauthorized and allows authorized GET/POST on /api/cron/reconcile", async () => {
    const unauthReq = new NextRequest(
      "http://localhost:3000/api/cron/reconcile",
      {
        method: "GET",
        headers: { authorization: "Bearer invalid" },
      }
    );
    expect((await reconcileGet(unauthReq)).status).toBe(401);

    const authGet = new NextRequest(
      "http://localhost:3000/api/cron/reconcile",
      {
        method: "GET",
        headers: { authorization: "Bearer test-cron-secret-123" },
      }
    );
    const resGet = await reconcileGet(authGet);
    expect(resGet.status).toBe(200);
    expect(await resGet.json()).toEqual({
      ok: true,
      billing: { checked: 3 },
      auditRetention: { deleted: 0 },
    });

    const authPost = new NextRequest(
      "http://localhost:3000/api/cron/reconcile",
      {
        method: "POST",
        headers: { authorization: "Bearer test-cron-secret-123" },
      }
    );
    expect((await reconcilePost(authPost)).status).toBe(200);
  });
});
