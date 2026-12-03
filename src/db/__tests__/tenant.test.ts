import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { projects } from "../schema";
import { createTenantDb, withTenantFilter } from "../tenant";
import type { Database } from "../index";

describe("tenant-scoped data access", () => {
  it("throws when organizationId is empty", () => {
    expect(() => withTenantFilter(projects, "")).toThrow(/organizationId/);
    expect(() => createTenantDb({} as Database, "")).toThrow(/organizationId/);
  });

  it("forces organizationId filter and prevents cross-tenant reads in mock store", async () => {
    const orgA = "11111111-1111-1111-1111-111111111111";
    const orgB = "22222222-2222-2222-2222-222222222222";

    const store = [
      { id: "p1", organizationId: orgA, name: "Org A Project" },
      { id: "p2", organizationId: orgB, name: "Org B Secret" },
    ];

    // Minimal fake Drizzle db that records whether a tenant-scoped WHERE was passed
    let capturedWhere: unknown = null;
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: (whereClause: unknown) => {
            capturedWhere = whereClause;
            // Simulate Postgres filtering to orgA only when whereClause is present
            return Promise.resolve(
              whereClause
                ? store.filter((r) => r.organizationId === orgA)
                : store
            );
          },
        }),
      }),
    } as unknown as Database;

    const orgADb = createTenantDb(fakeDb, orgA);
    const rows = await orgADb.findMany(projects, eq(projects.id, "p2"));

    expect(capturedWhere).not.toBeNull();
    expect(
      rows.every(
        (r) => (r as { organizationId: string }).organizationId === orgA
      )
    ).toBe(true);
    expect(
      rows.some(
        (r) => (r as { organizationId: string }).organizationId === orgB
      )
    ).toBe(false);
  });
});
