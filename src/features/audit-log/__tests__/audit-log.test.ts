import { describe, expect, it, vi } from "vitest";
import { sanitizeAuditMetadata } from "@/lib/audit";
import { AuthorizationError } from "@/lib/org-guards";
import { escapeCsvCell, formatAuditLogsCsv } from "../csv";

const mockRequirePermission = vi.fn();
vi.mock("@/lib/org-guards", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/org-guards")>(
      "@/lib/org-guards"
    );
  return {
    ...actual,
    requirePermission: (...args: unknown[]) => mockRequirePermission(...args),
  };
});

import { listAuditLogs } from "../queries";

describe("Audit log secret sanitization", () => {
  it("redacts secrets, tokens, and hashes recursively", () => {
    const clean = sanitizeAuditMetadata({
      actionBy: "owner@acme.test",
      token: "tok_secret_123",
      nested: {
        rawKey: "lk_live_abc",
        password: "pw",
        safeField: "kept",
      },
    }) as Record<string, unknown>;

    expect(clean.actionBy).toBe("owner@acme.test");
    expect(clean.token).toBe("[REDACTED]");
    const nested = clean.nested as Record<string, unknown>;
    expect(nested.rawKey).toBe("[REDACTED]");
    expect(nested.password).toBe("[REDACTED]");
    expect(nested.safeField).toBe("kept");
  });
});

describe("Audit CSV formula injection protection", () => {
  it("prefixes dangerous leading characters with a single quote", () => {
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell("\t=1+1")).toBe("'\t=1+1");
  });

  it("formats audit rows into safe CSV", () => {
    const csv = formatAuditLogsCsv([
      {
        id: "audit_1",
        createdAt: new Date("2026-12-08T00:00:00.000Z"),
        action: '=HYPERLINK("http://evil.com")',
        actorId: "user_1",
        targetType: "project",
        targetId: "proj_1",
        ipAddress: "127.0.0.1",
        metadata: { note: "safe" },
      },
    ]);

    const lines = csv.split("\n");
    expect(lines[0]).toContain("id,created_at,action");
    expect(lines[1]).toContain("\"'=HYPERLINK");
  });
});

describe("Audit log authorization", () => {
  it("rejects callers lacking audit:read (negative authorization test)", async () => {
    mockRequirePermission.mockRejectedValueOnce(
      new AuthorizationError("Missing required permission: audit:read")
    );

    await expect(
      listAuditLogs("11111111-1111-4111-8111-111111111111")
    ).rejects.toThrow(/audit:read/);
  });
});
