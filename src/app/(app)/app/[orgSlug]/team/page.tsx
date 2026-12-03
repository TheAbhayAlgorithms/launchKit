import { hasPermission } from "@/features/organizations/permissions";
import {
  getOrgBySlugForUser,
  listOrganizationMembers,
  listPendingInvitations,
} from "@/features/organizations/queries";
import { TeamManagement } from "@/features/organizations/components/team-management";

export default async function OrgTeamPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);

  const canInvite = hasPermission(ctx.membership.role, "member:invite");
  const canUpdateRole = hasPermission(
    ctx.membership.role,
    "member:update_role"
  );
  const canRemove = hasPermission(ctx.membership.role, "member:remove");

  const [members, invitations] = await Promise.all([
    listOrganizationMembers(ctx.organization.id),
    canInvite
      ? listPendingInvitations(ctx.organization.id)
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage members, roles, and invitations for {ctx.organization.name}.
        </p>
      </div>

      <TeamManagement
        organizationId={ctx.organization.id}
        currentUserId={ctx.user.id}
        currentUserRole={ctx.membership.role}
        canInvite={canInvite}
        canUpdateRole={canUpdateRole}
        canRemove={canRemove}
        members={members.map((m) => ({
          id: m.id,
          userId: m.userId,
          name: m.name,
          email: m.email,
          role: m.role,
        }))}
        invitations={invitations.map((inv) => ({
          id: inv.id,
          email: inv.email,
          role: inv.role,
          expiresAt: inv.expiresAt.toISOString(),
        }))}
      />
    </div>
  );
}
