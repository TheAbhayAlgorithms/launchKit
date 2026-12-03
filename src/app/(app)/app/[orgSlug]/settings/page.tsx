import { hasPermission } from "@/features/organizations/permissions";
import {
  getOrgBySlugForUser,
  listOrganizationMembers,
} from "@/features/organizations/queries";
import { OrgSettings } from "@/features/organizations/components/org-settings";

export default async function OrgSettingsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);

  const canUpdate = hasPermission(ctx.membership.role, "org:update");
  const isOwner = ctx.membership.role === "owner";

  const members = isOwner
    ? await listOrganizationMembers(ctx.organization.id)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Organization Settings
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Configure workspace details and ownership for {ctx.organization.name}.
        </p>
      </div>

      <OrgSettings
        organizationId={ctx.organization.id}
        initialName={ctx.organization.name}
        initialSlug={ctx.organization.slug}
        canUpdate={canUpdate}
        isOwner={isOwner}
        otherMembers={members
          .filter((m) => m.userId !== ctx.user.id)
          .map((m) => ({
            id: m.id,
            name: m.name,
            email: m.email,
            role: m.role,
          }))}
      />
    </div>
  );
}
