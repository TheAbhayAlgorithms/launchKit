import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { invitations, members, organizations, users } from "@/db/schema";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { requireOrgMembership, requirePermission } from "@/lib/org-guards";

/**
 * Lists all organizations the current verified user belongs to.
 */
export async function listUserOrganizations() {
  const { user } = await requireVerifiedUser();
  const db = getDb();

  return db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      role: members.role,
    })
    .from(members)
    .innerJoin(organizations, eq(members.organizationId, organizations.id))
    .where(eq(members.userId, user.id))
    .orderBy(asc(organizations.name));
}

/**
 * Lists all members of an organization after verifying `member:read`.
 */
export async function listOrganizationMembers(organizationId: string) {
  await requirePermission(organizationId, "member:read");
  const db = getDb();

  return db
    .select({
      id: members.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      role: members.role,
      createdAt: members.createdAt,
    })
    .from(members)
    .innerJoin(users, eq(members.userId, users.id))
    .where(eq(members.organizationId, organizationId))
    .orderBy(asc(members.createdAt));
}

/**
 * Lists pending invitations for an organization after verifying `member:invite`.
 */
export async function listPendingInvitations(organizationId: string) {
  await requirePermission(organizationId, "member:invite");
  const db = getDb();

  return db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
      createdAt: invitations.createdAt,
    })
    .from(invitations)
    .where(
      and(
        eq(invitations.organizationId, organizationId),
        eq(invitations.status, "pending")
      )
    )
    .orderBy(asc(invitations.createdAt));
}

/**
 * Resolves an organization by slug and verifies the current user's membership.
 */
export async function getOrgBySlugForUser(orgSlug: string) {
  return requireOrgMembership(orgSlug, "slug");
}

/**
 * Loads invitation metadata by ID for the /invite/[id] page.
 */
export async function getInvitationDetails(invitationId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      id: invitations.id,
      email: invitations.email,
      role: invitations.role,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
      organizationId: organizations.id,
      organizationName: organizations.name,
      organizationSlug: organizations.slug,
    })
    .from(invitations)
    .innerJoin(organizations, eq(invitations.organizationId, organizations.id))
    .where(eq(invitations.id, invitationId))
    .limit(1);

  return row ?? null;
}
