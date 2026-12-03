import { getOrgBySlugForUser } from "@/features/organizations/queries";

export default async function OrgOverviewPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {ctx.organization.name}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Signed in as {ctx.user.email} · Role:{" "}
          <span className="text-foreground font-medium">
            {ctx.membership.role}
          </span>
        </p>
      </div>

      <div className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-base font-semibold">Workspace ready</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Billing, entitlements, and sample projects will be added in Modules
          5–9.
        </p>
      </div>
    </div>
  );
}
