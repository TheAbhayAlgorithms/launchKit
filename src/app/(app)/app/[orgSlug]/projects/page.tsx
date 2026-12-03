import { getOrgBySlugForUser } from "@/features/organizations/queries";
import { listProjects } from "@/features/projects/queries";
import { ProjectsManager } from "@/features/projects/components/projects-manager";

export default async function OrgProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ orgSlug }, query] = await Promise.all([params, searchParams]);
  const ctx = await getOrgBySlugForUser(orgSlug);
  const result = await listProjects(ctx.organization.id, query);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Sample tenant-scoped resource for {ctx.organization.name}.
        </p>
      </div>

      <ProjectsManager
        organizationId={ctx.organization.id}
        items={result.items.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          status: p.status,
          createdAt: p.createdAt.toISOString(),
        }))}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
        search={result.search}
        sort={result.sort}
      />
    </div>
  );
}
