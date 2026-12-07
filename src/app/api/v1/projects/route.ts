import { and, asc, count, eq, gt } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { apiIdempotencyKeys, projects } from "@/db/schema";
import { checkLimit, EntitlementError } from "@/features/billing/entitlements";
import { apiError, authenticateApiKey } from "@/features/api-keys/auth";
import { enqueueOutgoingWebhookEvent } from "@/features/api-keys/webhooks";

const listQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const createBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
});

export async function GET(req: NextRequest) {
  const authResult = await authenticateApiKey(req, "projects:read");
  if (!authResult.ok) {
    return authResult.response;
  }

  const parsedQuery = listQuerySchema.safeParse({
    cursor: req.nextUrl.searchParams.get("cursor") ?? undefined,
    limit: req.nextUrl.searchParams.get("limit") ?? undefined,
  });

  if (!parsedQuery.success) {
    return apiError(400, "INVALID_QUERY", "Invalid cursor or limit parameter.");
  }

  const { organizationId } = authResult.context;
  const { cursor, limit } = parsedQuery.data;
  const db = getDb();

  const whereClause = cursor
    ? and(eq(projects.organizationId, organizationId), gt(projects.id, cursor))
    : eq(projects.organizationId, organizationId);

  const rows = await db
    .select()
    .from(projects)
    .where(whereClause)
    .orderBy(asc(projects.id))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (data[data.length - 1]?.id ?? null) : null;

  return NextResponse.json({
    data,
    pagination: { nextCursor, hasMore },
  });
}

export async function POST(req: NextRequest) {
  const authResult = await authenticateApiKey(req, "projects:write");
  if (!authResult.ok) {
    return authResult.response;
  }

  const { organizationId } = authResult.context;
  const db = getDb();

  const idempotencyKey = req.headers.get("idempotency-key")?.trim();
  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(apiIdempotencyKeys)
      .where(
        and(
          eq(apiIdempotencyKeys.organizationId, organizationId),
          eq(apiIdempotencyKeys.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);

    if (existing) {
      return NextResponse.json(existing.responseBody, {
        status: existing.statusCode,
      });
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = createBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid project payload."
    );
  }

  const [existingCount] = await db
    .select({ value: count() })
    .from(projects)
    .where(eq(projects.organizationId, organizationId));

  try {
    await checkLimit(organizationId, "projects", existingCount?.value ?? 0);
  } catch (err) {
    if (err instanceof EntitlementError) {
      return apiError(403, "LIMIT_REACHED", err.message);
    }
    throw err;
  }

  const [created] = await db
    .insert(projects)
    .values({
      organizationId,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      status: "active",
    })
    .returning();

  const responseBody = { data: created };

  if (idempotencyKey && created) {
    await db
      .insert(apiIdempotencyKeys)
      .values({
        organizationId,
        idempotencyKey,
        statusCode: 201,
        responseBody,
      })
      .onConflictDoNothing();
  }

  if (created) {
    await enqueueOutgoingWebhookEvent(organizationId, "project.created", {
      projectId: created.id,
      name: created.name,
    });
  }

  return NextResponse.json(responseBody, { status: 201 });
}
