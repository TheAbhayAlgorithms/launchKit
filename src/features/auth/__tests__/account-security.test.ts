import { beforeEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../../../next.config";

const mockRequireVerifiedUser = vi.fn();
vi.mock("@/lib/auth-guards", () => ({
  requireVerifiedUser: () => mockRequireVerifiedUser(),
}));

const mockGetSession = vi.fn();
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
    },
  }),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

vi.mock("@/lib/audit", () => ({
  writeAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: () =>
            Promise.resolve([
              { organizationId: "org_1", orgName: "Acme Corp" },
            ]),
        }),
        where: () => Promise.resolve([{ id: "mem_1" }]),
      }),
    }),
  }),
}));

import { deleteAccountAction } from "../account-actions";
import { GET as exportAccountData } from "@/app/api/account/export/route";

describe("Module 15 security hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("emits CSP and security headers in next.config.ts", async () => {
    const headerRules = await nextConfig.headers?.();
    expect(headerRules).toBeDefined();
    const headers = headerRules?.[0]?.headers ?? [];
    const keys = headers.map((h) => h.key);

    expect(keys).toContain("Content-Security-Policy");
    expect(keys).toContain("X-Frame-Options");
    expect(keys).toContain("X-Content-Type-Options");
    expect(keys).toContain("Referrer-Policy");
    expect(keys).toContain("Permissions-Policy");
  });

  it("rejects anonymous callers on GET /api/account/export with 401", async () => {
    mockGetSession.mockResolvedValueOnce(null);
    const res = await exportAccountData();
    expect(res.status).toBe(401);
  });

  it("blocks account deletion when confirmation email mismatches or user is sole org owner", async () => {
    mockRequireVerifiedUser.mockResolvedValue({
      user: { id: "user_1", email: "owner@acme.test", emailVerified: true },
      session: { id: "sess_1" },
    });

    const mismatch = await deleteAccountAction({
      confirmEmail: "wrong@acme.test",
    });
    expect(mismatch.ok).toBe(false);
    expect(mismatch.error).toContain("does not match");

    const soleOwner = await deleteAccountAction({
      confirmEmail: "owner@acme.test",
    });
    expect(soleOwner.ok).toBe(false);
    expect(soleOwner.error).toContain("sole owner");
  });
});
