import { searchAdminOrganizations } from "@/features/admin/queries";
import { AdminOrgsClient } from "@/features/admin/components/admin-orgs-client";

export default async function AdminOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const orgs = await searchAdminOrganizations(q);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Organizations</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Inspect organizations and grant time-boxed entitlement overrides.
        </p>
      </div>

      <AdminOrgsClient organizations={orgs} initialQuery={q} />
    </div>
  );
}
