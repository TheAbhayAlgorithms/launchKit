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

const SENSITIVE_KEY_PATTERN =
  /^(password|pass|secret|token|apiKey|api_key|authorization|cookie|keyHash|key_hash|secretEncrypted|secret_encrypted|rawKey|raw_key)$/i;

/**
 * Recursively redacts sensitive keys from audit metadata before persistence.
 */
export function sanitizeAuditMetadata(
  value: unknown,
  seen = new WeakSet<object>()
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditMetadata(item, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);

    const sanitized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      sanitized[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeAuditMetadata(entry, seen);
    }
    return sanitized;
  }

  return value;
}

/**
 * Appends an immutable audit log record. Never stores secrets or tokens.
 * Note: The application intentionally provides no update or delete path for audit logs
 * apart from the scheduled retention cleanup job.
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
    // Outside request context
  }

  const metadata = input.metadata
    ? (sanitizeAuditMetadata(input.metadata) as Record<string, unknown>)
    : null;

  await db.insert(auditLogs).values({
    organizationId: input.organizationId ?? null,
    actorId: input.actorId ?? null,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    ipAddress,
    userAgent,
    metadata,
  });
}
