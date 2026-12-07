import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import type { Database } from "@/db";
import { authenticateApiKey } from "../auth";
import {
  decryptSecret,
  encryptSecret,
  generateApiKey,
  hashApiKey,
  signWebhookPayload,
} from "../crypto";
import { isPrivateIp, validateWebhookUrl } from "../ssrf";

const ORG_A = "11111111-1111-4111-8111-111111111111";

function makeBearerRequest(rawKey: string): NextRequest {
  return {
    headers: new Headers({ authorization: `Bearer ${rawKey}` }),
  } as unknown as NextRequest;
}

function makeFakeDb(row: Record<string, unknown> | null): Database {
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(row ? [row] : []),
        }),
      }),
    }),
    update: () => ({
      set: () => ({
        where: () => Promise.resolve([]),
      }),
    }),
  } as unknown as Database;
}

describe("API key authentication (revoked, expired, wrong scope, rate limited)", () => {
  const { rawKey, keyHash } = generateApiKey();

  const proEntitlements = vi.fn().mockResolvedValue({
    effectivePlanKey: "pro",
    status: "active",
    isRestricted: false,
    maxSeats: 50,
    limits: { projects: 25, apiRequestsPerMonth: 50_000 },
    features: {
      apiKeys: true,
      outgoingWebhooks: true,
      auditLogExport: true,
      prioritySupport: false,
    },
  });

  it("rejects revoked API keys with 401", async () => {
    const db = makeFakeDb({
      id: "key_1",
      organizationId: ORG_A,
      keyHash,
      scopes: ["projects:read"],
      revokedAt: new Date(Date.now() - 1000),
      expiresAt: null,
    });

    const res = await authenticateApiKey(
      makeBearerRequest(rawKey),
      "projects:read",
      { db }
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(401);
      const body = (await res.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("API_KEY_REVOKED");
    }
  });

  it("rejects expired API keys with 401", async () => {
    const db = makeFakeDb({
      id: "key_2",
      organizationId: ORG_A,
      keyHash,
      scopes: ["projects:read"],
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    });

    const res = await authenticateApiKey(
      makeBearerRequest(rawKey),
      "projects:read",
      { db }
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(401);
      const body = (await res.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("API_KEY_EXPIRED");
    }
  });

  it("rejects wrong scope with 403", async () => {
    const db = makeFakeDb({
      id: "key_3",
      organizationId: ORG_A,
      keyHash,
      scopes: ["projects:read"],
      revokedAt: null,
      expiresAt: null,
    });

    const res = await authenticateApiKey(
      makeBearerRequest(rawKey),
      "projects:write",
      { db }
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(403);
      const body = (await res.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("INSUFFICIENT_SCOPE");
    }
  });

  it("rejects rate-limited API keys with 429", async () => {
    const db = makeFakeDb({
      id: "key_4",
      organizationId: ORG_A,
      keyHash,
      scopes: ["projects:read"],
      revokedAt: null,
      expiresAt: null,
    });

    const res = await authenticateApiKey(
      makeBearerRequest(rawKey),
      "projects:read",
      {
        db,
        getEntitlementsFn: proEntitlements,
        checkRateLimitFn: async () => ({
          allowed: false,
          remaining: 0,
          resetAt: new Date(Date.now() + 10_000),
        }),
      }
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(429);
      const body = (await res.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("RATE_LIMITED");
    }
  });
});

describe("SSRF protection & webhook crypto", () => {
  it("blocks private, loopback, metadata, and non-HTTPS URLs", async () => {
    expect(isPrivateIp("127.0.0.1")).toBe(true);
    expect(isPrivateIp("169.254.169.254")).toBe(true);
    expect(isPrivateIp("10.0.0.5")).toBe(true);
    expect(isPrivateIp("192.168.1.1")).toBe(true);
    expect(isPrivateIp("::1")).toBe(true);
    expect(isPrivateIp("8.8.8.8")).toBe(false);

    await expect(validateWebhookUrl("http://example.com/hook")).rejects.toThrow(
      /HTTPS/
    );

    await expect(validateWebhookUrl("https://localhost/hook")).rejects.toThrow(
      /internal/
    );

    await expect(
      validateWebhookUrl("https://169.254.169.254/latest/meta-data")
    ).rejects.toThrow(/private/);

    await expect(
      validateWebhookUrl("https://evil-dns.example.com/hook", async () => [
        { address: "127.0.0.1" },
      ])
    ).rejects.toThrow(/private/);

    const valid = await validateWebhookUrl(
      "https://webhooks.example.com/events",
      async () => [{ address: "93.184.216.34" }]
    );
    expect(valid.hostname).toBe("webhooks.example.com");
  });

  it("hashes API keys, encrypts/decrypts secrets, and signs payloads", () => {
    const { rawKey, prefix, keyHash } = generateApiKey();
    expect(rawKey.startsWith("lk_live_")).toBe(true);
    expect(rawKey.startsWith(prefix)).toBe(true);
    expect(hashApiKey(rawKey)).toBe(keyHash);

    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.DATABASE_URL = "postgresql://localhost:5434/launchkit";
    process.env.BETTER_AUTH_SECRET =
      "test-secret-with-at-least-32-characters-long";

    const encrypted = encryptSecret("whsec_lk_supersecret");
    expect(encrypted).not.toContain("whsec_lk_supersecret");
    expect(decryptSecret(encrypted)).toBe("whsec_lk_supersecret");

    const sig = signWebhookPayload("whsec_test", 1700000000, '{"ok":true}');
    expect(sig).toMatch(/^t=1700000000,v1=[a-f0-9]{64}$/);
  });
});
