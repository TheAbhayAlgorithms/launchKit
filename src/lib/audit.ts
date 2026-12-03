import { headers } from "next/headers";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export interface WriteAuditInput {
  organizationId?: string | null;
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  "password",
  "secret",
  "token",
  "apiKey",
  "api_key",
  "authorization",
  "cookie",
]);

function sanitizeMetadata(
  metadata?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!metadata) {
    return undefined;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    sanitized[key] = REDACTED_KEYS.has(key) ? "[REDACTED]" : value;
  }
  return sanitized;
}

/**
 * Appends an immutable audit log record. Never stores secrets or tokens.
 */
export async function writeAudit(input: WriteAuditInput): Promise<void> {
  const db = getDb();
  let ipAddress: string | null = null;
  let userAgent: string | null = null;

  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    ipAddress = forwarded
      ? (forwarded.split(",")[0]?.trim() ?? null)
      : hdrs.get("x-real-ip");
    userAgent = hdrs.get("user-agent");
  } catch {
    // Outside request context (e.g. unit/integration tests or background jobs)
  }

  await db.insert(auditLogs).values({
    organizationId: input.organizationId ?? null,
    actorId: input.actorId ?? null,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    ipAddress,
    userAgent,
    metadata: sanitizeMetadata(input.metadata) ?? null,
  });
}
