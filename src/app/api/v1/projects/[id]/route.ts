import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { projects } from "@/db/schema";
import { apiError, authenticateApiKey } from "@/features/api-keys/auth";
import { enqueueOutgoingWebhookEvent } from "@/features/api-keys/webhooks";

const uuidSchema = z.string().uuid();

const patchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await authenticateApiKey(req, "projects:read");
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, "INVALID_ID", "Invalid project ID.");
  }

  const db = getDb();
  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, id),
        eq(projects.organizationId, authResult.context.organizationId)
      )
    )
    .limit(1);

  if (!project) {
    return apiError(404, "NOT_FOUND", "Project not found.");
  }

  return NextResponse.json({ data: project });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await authenticateApiKey(req, "projects:write");
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, "INVALID_ID", "Invalid project ID.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid update payload."
    );
  }

  const db = getDb();
  const [updated] = await db
    .update(projects)
    .set(parsed.data)
    .where(
      and(
        eq(projects.id, id),
        eq(projects.organizationId, authResult.context.organizationId)
      )
    )
    .returning();

  if (!updated) {
    return apiError(404, "NOT_FOUND", "Project not found.");
  }

  await enqueueOutgoingWebhookEvent(
    authResult.context.organizationId,
    "project.updated",
    { projectId: updated.id, name: updated.name, status: updated.status }
  );

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await authenticateApiKey(req, "projects:write");
  if (!authResult.ok) {
    return authResult.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, "INVALID_ID", "Invalid project ID.");
  }

  const db = getDb();
  const [deleted] = await db
    .delete(projects)
    .where(
      and(
        eq(projects.id, id),
        eq(projects.organizationId, authResult.context.organizationId)
      )
    )
    .returning();

  if (!deleted) {
    return apiError(404, "NOT_FOUND", "Project not found.");
  }

  await enqueueOutgoingWebhookEvent(
    authResult.context.organizationId,
    "project.deleted",
    { projectId: deleted.id }
  );

  return NextResponse.json({ deleted: true, id: deleted.id });
}
