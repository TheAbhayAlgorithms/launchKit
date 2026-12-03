import { getDb } from "@/db";
import { entitlementOverrides } from "@/db/schema";
import { writeAudit } from "@/lib/audit";

export interface GrantOverrideInput {
  organizationId: string;
  featureOrLimitKey: string;
  value: boolean | number | string;
  reason: string;
  grantedByUserId: string;
  expiresAt?: Date | null;
}

/**
 * Grants a time-boxed (or permanent) entitlement override for an organization
 * and records an audit log entry.
 */
export async function grantEntitlementOverride(input: GrantOverrideInput) {
  const db = getDb();

  const [override] = await db
    .insert(entitlementOverrides)
    .values({
      organizationId: input.organizationId,
      featureOrLimitKey: input.featureOrLimitKey,
      value: input.value,
      reason: input.reason,
      grantedBy: input.grantedByUserId,
      expiresAt: input.expiresAt ?? null,
    })
    .returning();

  await writeAudit({
    organizationId: input.organizationId,
    actorId: input.grantedByUserId,
    action: "billing.entitlement_override_granted",
    targetType: "organization",
    targetId: input.organizationId,
    metadata: {
      featureOrLimitKey: input.featureOrLimitKey,
      value: input.value,
      reason: input.reason,
      expiresAt: input.expiresAt?.toISOString() ?? null,
    },
  });

  return override;
}
