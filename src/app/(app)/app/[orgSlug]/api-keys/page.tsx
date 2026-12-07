import Link from "next/link";
import { hasPermission } from "@/features/organizations/permissions";
import { getOrgBySlugForUser } from "@/features/organizations/queries";
import {
  listOrganizationApiKeys,
  listOutgoingWebhooks,
} from "@/features/api-keys/queries";
import { ApiKeysManager } from "@/features/api-keys/components/api-keys-manager";

export default async function OrgApiKeysPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await getOrgBySlugForUser(orgSlug);
  const canManage = hasPermission(ctx.membership.role, "api_keys:manage");

  const [keys, webhooks] = await Promise.all([
    listOrganizationApiKeys(ctx.organization.id),
    listOutgoingWebhooks(ctx.organization.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            API Keys &amp; Webhooks
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage Bearer API keys and signed outgoing webhooks for{" "}
            {ctx.organization.name}.
          </p>
        </div>
        <Link
          href="/api/v1/openapi.json"
          target="_blank"
          className="text-xs font-medium underline underline-offset-4"
        >
          OpenAPI 3.1 Spec
        </Link>
      </div>

      <ApiKeysManager
        organizationId={ctx.organization.id}
        canManage={canManage}
        keys={keys.map((k) => ({
          id: k.id,
          name: k.name,
          prefix: k.prefix,
          scopes: k.scopes,
          lastUsedAt: k.lastUsedAt ? k.lastUsedAt.toISOString() : null,
          expiresAt: k.expiresAt ? k.expiresAt.toISOString() : null,
          revokedAt: k.revokedAt ? k.revokedAt.toISOString() : null,
        }))}
        webhooks={webhooks.map((w) => ({
          id: w.id,
          url: w.url,
          events: w.events,
          enabled: w.enabled,
        }))}
      />
    </div>
  );
}
