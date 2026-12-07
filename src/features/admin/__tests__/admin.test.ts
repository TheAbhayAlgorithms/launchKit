import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminNotFoundError, requirePlatformAdmin } from "@/lib/admin-guards";

const mockGetSession = vi.fn();
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
    },
  }),
}));

const mockNotFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({
  notFound: () => mockNotFound(),
  redirect: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const mockWriteAudit = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/audit", () => ({
  writeAudit: (...args: unknown[]) => mockWriteAudit(...args),
}));

vi.mock("@/db", () => ({
  getDb: () => ({
    update: () => ({
      set: () => ({
        where: () => Promise.resolve([]),
      }),
    }),
    delete: () => ({
      where: () => Promise.resolve([]),
    }),
    transaction: async (fn: (tx: unknown) => Promise<void>) =>
      fn({
        update: () => ({ set: () => ({ where: () => Promise.resolve([]) }) }),
        delete: () => ({ where: () => Promise.resolve([]) }),
      }),
  }),
}));

import {
  banUserAction,
  revokeUserSessionsAction,
  unbanUserAction,
} from "../actions";

const TARGET_USER_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_USER_ID = "11111111-1111-4111-8111-111111111111";

describe("Platform admin 404 guard & audit enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 404 (notFound) for anonymous users, regular users, and admins without 2FA", async () => {
    mockGetSession.mockResolvedValueOnce(null);
    await expect(requirePlatformAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    mockGetSession.mockResolvedValueOnce({
      user: { id: "u1", role: "user", twoFactorEnabled: true, banned: false },
      session: { id: "s1" },
    });
    await expect(requirePlatformAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    mockGetSession.mockResolvedValueOnce({
      user: { id: "u2", role: "admin", twoFactorEnabled: false, banned: false },
      session: { id: "s2" },
    });
    await expect(requirePlatformAdmin()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("throws 404 AdminNotFoundError on admin actions for non-admins", async () => {
    mockGetSession.mockResolvedValue({
      user: { id: "u1", role: "user", twoFactorEnabled: true, banned: false },
      session: { id: "s1" },
    });

    await expect(
      banUserAction({ userId: TARGET_USER_ID, reason: "Abuse" })
    ).rejects.toBeInstanceOf(AdminNotFoundError);

    await expect(
      revokeUserSessionsAction({ userId: TARGET_USER_ID })
    ).rejects.toBeInstanceOf(AdminNotFoundError);
  });

  it("audits every admin mutation when called by a 2FA-verified admin", async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: ADMIN_USER_ID,
        role: "admin",
        twoFactorEnabled: true,
        banned: false,
      },
      session: { id: "s_admin" },
    });

    const banRes = await banUserAction({
      userId: TARGET_USER_ID,
      reason: "Policy violation",
    });
    expect(banRes.ok).toBe(true);
    expect(mockWriteAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: ADMIN_USER_ID,
        action: "admin.user_banned",
        targetId: TARGET_USER_ID,
      })
    );

    const unbanRes = await unbanUserAction({ userId: TARGET_USER_ID });
    expect(unbanRes.ok).toBe(true);
    expect(mockWriteAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: ADMIN_USER_ID,
        action: "admin.user_unbanned",
      })
    );
  });
});
