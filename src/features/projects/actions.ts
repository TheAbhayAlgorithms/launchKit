"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { projects } from "@/db/schema";
import { checkLimit, EntitlementError } from "@/features/billing/entitlements";
import { writeAudit } from "@/lib/audit";
import { requirePermission } from "@/lib/org-guards";
import {
  createProjectSchema,
  deleteProjectSchema,
  updateProjectSchema,
} from "./schemas";

export interface ProjectActionResult {
  ok: boolean;
  error?: string;
}

export async function createProjectAction(
  input: unknown
): Promise<ProjectActionResult> {
  const parsed = createProjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project input.",
    };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "projects:write"
  );
  const db = getDb();

  const [existingCount] = await db
    .select({ value: count() })
    .from(projects)
    .where(eq(projects.organizationId, ctx.organization.id));

  try {
    await checkLimit(
      ctx.organization.id,
      "projects",
      existingCount?.value ?? 0
    );
  } catch (err) {
    if (err instanceof EntitlementError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }

  const [created] = await db
    .insert(projects)
    .values({
      organizationId: ctx.organization.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      status: "active",
      createdBy: ctx.user.id,
    })
    .returning();

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "project.created",
    targetType: "project",
    targetId: created?.id ?? null,
    metadata: { name: parsed.data.name },
  });

  revalidatePath(`/app/${ctx.organization.slug}/projects`);
  return { ok: true };
}

export async function updateProjectAction(
  input: unknown
): Promise<ProjectActionResult> {
  const parsed = updateProjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project update.",
    };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "projects:write"
  );
  const db = getDb();

  const [updated] = await db
    .update(projects)
    .set({
      name: parsed.data.name,
      description: parsed.data.description || null,
      status: parsed.data.status,
    })
    .where(
      and(
        eq(projects.id, parsed.data.projectId),
        eq(projects.organizationId, ctx.organization.id)
      )
    )
    .returning();

  if (!updated) {
    return { ok: false, error: "Project not found." };
  }

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "project.updated",
    targetType: "project",
    targetId: updated.id,
    metadata: { name: updated.name, status: updated.status },
  });

  revalidatePath(`/app/${ctx.organization.slug}/projects`);
  return { ok: true };
}

export async function deleteProjectAction(
  input: unknown
): Promise<ProjectActionResult> {
  const parsed = deleteProjectSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid project ID." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "projects:write"
  );
  const db = getDb();

  const [deleted] = await db
    .delete(projects)
    .where(
      and(
        eq(projects.id, parsed.data.projectId),
        eq(projects.organizationId, ctx.organization.id)
      )
    )
    .returning();

  if (!deleted) {
    return { ok: false, error: "Project not found." };
  }

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "project.deleted",
    targetType: "project",
    targetId: deleted.id,
    metadata: { name: deleted.name },
  });

  revalidatePath(`/app/${ctx.organization.slug}/projects`);
  return { ok: true };
}
