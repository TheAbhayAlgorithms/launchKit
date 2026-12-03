import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { members, organizations } from "@/db/schema";
import { requireVerifiedUser } from "./auth-guards";
import {
  hasPermission,
  type OrgRole,
  type Permission,
} from "@/features/organizations/permissions";

export class AuthorizationError extends Error {
  readonly status = 403;

  constructor(message = "Forbidden") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export interface VerifiedOrgContext {
  user: Awaited<ReturnType<typeof requireVerifiedUser>>["user"];
  session: Awaited<ReturnType<typeof requireVerifiedUser>>["session"];
  organization: {
    id: string;
    name: string;
    slug: string;
    auditRetentionDays: number;
  };
  membership: {
    id: string;
    role: OrgRole;
  };
}

/**
 * Verifies the current user's active membership in the organization (by ID or slug).
 * Queries PostgreSQL directly on every request so removed members lose access immediately.
 */
export async function requireOrgMembership(
  orgIdOrSlug: string,
  by: "id" | "slug" = "id"
): Promise<VerifiedOrgContext> {
  const { user, session } = await requireVerifiedUser();
  const db = getDb();

  const whereOrg =
    by === "slug"
      ? eq(organizations.slug, orgIdOrSlug)
      : eq(organizations.id, orgIdOrSlug);

  const [row] = await db
    .select({
      orgId: organizations.id,
      orgName: organizations.name,
      orgSlug: organizations.slug,
      auditRetentionDays: organizations.auditRetentionDays,
      memberId: members.id,
      memberRole: members.role,
    })
    .from(organizations)
    .innerJoin(
      members,
      and(
        eq(members.organizationId, organizations.id),
        eq(members.userId, user.id)
      )
    )
    .where(whereOrg)
    .limit(1);

  if (!row) {
    throw new AuthorizationError(
      "You do not have access to this organization."
    );
  }

  return {
    user,
    session,
    organization: {
      id: row.orgId,
      name: row.orgName,
      slug: row.orgSlug,
      auditRetentionDays: row.auditRetentionDays,
    },
    membership: {
      id: row.memberId,
      role: row.memberRole as OrgRole,
    },
  };
}

/**
 * Enforces that the authenticated user is a member of `organizationId`
 * and holds the required RBAC permission.
 */
export async function requirePermission(
  organizationId: string,
  permission: Permission
): Promise<VerifiedOrgContext> {
  const ctx = await requireOrgMembership(organizationId, "id");

  if (!hasPermission(ctx.membership.role, permission)) {
    throw new AuthorizationError(`Missing required permission: ${permission}`);
  }

  return ctx;
}
