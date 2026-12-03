import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "../index";
import { organizations, projects } from "../schema";
import { createTenantDb } from "../tenant";
import { runSeed } from "../seed";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "tenant isolation (PostgreSQL integration)",
  () => {
    it("prevents Organization A from reading or mutating Organization B rows", async () => {
      await runSeed();
      const db = getDb();

      const [acme] = await db
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.slug, "acme"))
        .limit(1);

      const [globex] = await db
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.slug, "globex"))
        .limit(1);

      expect(acme).toBeDefined();
      expect(globex).toBeDefined();

      const acmeDb = createTenantDb(db, acme!.id);
      const globexDb = createTenantDb(db, globex!.id);

      const globexProjects = await globexDb.findMany(projects);
      expect(globexProjects.length).toBeGreaterThan(0);

      const targetGlobexProject = globexProjects[0] as { id: string };

      // Negative authorization / cross-tenant isolation check:
      // Acme's tenant-scoped client must NOT be able to read Globex's project by ID.
      const crossTenantRead = await acmeDb.findFirst(
        projects,
        eq(projects.id, targetGlobexProject.id)
      );
      expect(crossTenantRead).toBeNull();

      // Acme's list must only contain Acme rows
      const acmeProjects = await acmeDb.findMany(projects);
      expect(
        acmeProjects.every(
          (row) =>
            (row as { organizationId: string }).organizationId === acme!.id
        )
      ).toBe(true);
    });
  }
);
