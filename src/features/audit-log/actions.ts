"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { organizations } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/org-guards";

const updateRetentionSchema = z.object({
  organizationId: z.string().uuid(),
  auditRetentionDays: z.coerce
    .number()
    .int()
    .min(7, "Retention must be at least 7 days")
    .max(3650, "Retention cannot exceed 3650 days"),
});

export async function updateAuditRetentionAction(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = updateRetentionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid retention setting.",
    };
  }

  const ctx = await requirePermission(parsed.data.organizationId, "org:update");
  const db = getDb();

  await db
    .update(organizations)
    .set({ auditRetentionDays: parsed.data.auditRetentionDays })
    .where(eq(organizations.id, ctx.organization.id));

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "audit.retention_updated",
    targetType: "organization",
    targetId: ctx.organization.id,
    metadata: { auditRetentionDays: parsed.data.auditRetentionDays },
  });

  revalidatePath(`/app/${ctx.organization.slug}/audit-log`);
  return { ok: true };
}
