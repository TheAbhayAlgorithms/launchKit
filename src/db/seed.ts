import { eq } from "drizzle-orm";
import { getDb } from "./index";
import {
  members,
  organizations,
  projects,
  subscriptions,
  users,
} from "./schema";
import { createTenantDb } from "./tenant";
import { logger } from "../lib/logger";

const SEED_USERS = [
  {
    email: "owner@acme.test",
    name: "Acme Owner",
    role: "admin",
    emailVerified: true,
  },
  {
    email: "admin@acme.test",
    name: "Acme Admin",
    role: "user",
    emailVerified: true,
  },
  {
    email: "member@acme.test",
    name: "Acme Member",
    role: "user",
    emailVerified: true,
  },
  {
    email: "owner@globex.test",
    name: "Globex Owner",
    role: "user",
    emailVerified: true,
  },
] as const;

const SEED_ORGS = [
  { name: "Acme Corp", slug: "acme" },
  { name: "Globex Inc", slug: "globex" },
] as const;

/**
 * Idempotent database seed creating 2 organizations, users across all roles
 * (owner, admin, member, and platform admin), free subscriptions, and sample projects.
 */
export async function runSeed() {
  const db = getDb();

  const userMap = new Map<string, string>();
  for (const u of SEED_USERS) {
    await db
      .insert(users)
      .values(u)
      .onConflictDoNothing({ target: users.email });

    const [row] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, u.email))
      .limit(1);

    if (!row) {
      throw new Error(`Failed to resolve seeded user: ${u.email}`);
    }
    userMap.set(u.email, row.id);
  }

  const orgMap = new Map<string, string>();
  for (const org of SEED_ORGS) {
    await db
      .insert(organizations)
      .values(org)
      .onConflictDoNothing({ target: organizations.slug });

    const [row] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, org.slug))
      .limit(1);

    if (!row) {
      throw new Error(`Failed to resolve seeded organization: ${org.slug}`);
    }
    orgMap.set(org.slug, row.id);

    await db
      .insert(subscriptions)
      .values({
        organizationId: row.id,
        planKey: "free",
        interval: "month",
        status: "active",
        seats: 3,
        unitAmountMinor: 0,
        currency: "usd",
      })
      .onConflictDoNothing({ target: subscriptions.organizationId });
  }

  const acmeId = orgMap.get("acme")!;
  const globexId = orgMap.get("globex")!;

  const memberships = [
    {
      organizationId: acmeId,
      userId: userMap.get("owner@acme.test")!,
      role: "owner",
    },
    {
      organizationId: acmeId,
      userId: userMap.get("admin@acme.test")!,
      role: "admin",
    },
    {
      organizationId: acmeId,
      userId: userMap.get("member@acme.test")!,
      role: "member",
    },
    {
      organizationId: globexId,
      userId: userMap.get("owner@globex.test")!,
      role: "owner",
    },
  ];

  for (const m of memberships) {
    await db
      .insert(members)
      .values(m)
      .onConflictDoNothing({
        target: [members.organizationId, members.userId],
      });
  }

  const acmeDb = createTenantDb(db, acmeId);
  const existingAcmeProjects = await acmeDb.findMany(projects);
  if (existingAcmeProjects.length === 0) {
    await acmeDb.insert(projects, {
      name: "Acme Launch Project",
      description: "Seeded sample project for Acme Corp",
      status: "active",
      createdBy: userMap.get("owner@acme.test")!,
    });
  }

  const globexDb = createTenantDb(db, globexId);
  const existingGlobexProjects = await globexDb.findMany(projects);
  if (existingGlobexProjects.length === 0) {
    await globexDb.insert(projects, {
      name: "Globex Secret Project",
      description: "Seeded sample project for Globex Inc",
      status: "active",
      createdBy: userMap.get("owner@globex.test")!,
    });
  }

  logger.info("Database seed completed", {
    organizations: SEED_ORGS.length,
    users: SEED_USERS.length,
  });
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error("Database seed failed", { error: err });
      process.exit(1);
    });
}
