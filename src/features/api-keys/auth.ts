import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, type Database } from "@/db";
import { apiKeys } from "@/db/schema";
import { getEntitlements } from "@/features/billing/entitlements";
import { consumeUsageQuota } from "@/features/billing/usage";
import { checkRateLimit } from "@/lib/rate-limit";
import { hashApiKey } from "./crypto";
import type { ApiKeyScope } from "./schemas";

const PER_KEY_RATE_LIMIT = { maxRequests: 60, windowMs: 60_000 };

export interface AuthenticatedApiKey {
  keyId: string;
  organizationId: string;
  scopes: string[];
}

export function apiError(
  status: number,
  code: string,
  message: string,
  extraHeaders?: Record<string, string>
) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: extraHeaders }
  );
}

/**
 * Authenticates a Bearer API key against PostgreSQL, enforcing:
 * - Valid prefix and SHA-256 hash
 * - Not revoked and not expired
 * - Required scope
 * - Plan `apiKeys` entitlement
 * - Per-key rate limit and monthly API request quota
 */
export async function authenticateApiKey(
  req: NextRequest,
  requiredScope: ApiKeyScope,
  deps?: {
    db?: Database;
    checkRateLimitFn?: typeof checkRateLimit;
    getEntitlementsFn?: typeof getEntitlements;
    consumeQuotaFn?: typeof consumeUsageQuota;
  }
): Promise<
  | { ok: true; context: AuthenticatedApiKey }
  | { ok: false; response: NextResponse }
> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return {
      ok: false,
      response: apiError(
        401,
        "UNAUTHORIZED",
        "Missing or invalid Bearer API key."
      ),
    };
  }

  const rawKey = authHeader.slice("Bearer ".length).trim();
  if (!rawKey.startsWith("lk_live_")) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Invalid API key format."),
    };
  }

  const db = deps?.db ?? getDb();
  const keyHash = hashApiKey(rawKey);

  const [keyRow] = await db
    .select()
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, keyHash))
    .limit(1);

  if (!keyRow) {
    return {
      ok: false,
      response: apiError(401, "INVALID_API_KEY", "API key not recognized."),
    };
  }

  if (keyRow.revokedAt) {
    return {
      ok: false,
      response: apiError(401, "API_KEY_REVOKED", "API key has been revoked."),
    };
  }

  if (keyRow.expiresAt && keyRow.expiresAt <= new Date()) {
    return {
      ok: false,
      response: apiError(401, "API_KEY_EXPIRED", "API key has expired."),
    };
  }

  if (!keyRow.scopes.includes(requiredScope)) {
    return {
      ok: false,
      response: apiError(
        403,
        "INSUFFICIENT_SCOPE",
        `API key lacks required scope: ${requiredScope}.`
      ),
    };
  }

  const entitlements = await (deps?.getEntitlementsFn ?? getEntitlements)(
    keyRow.organizationId,
    db
  );
  if (!entitlements.features.apiKeys) {
    return {
      ok: false,
      response: apiError(
        403,
        "FEATURE_NOT_ENABLED",
        "API keys require a Pro or Business plan."
      ),
    };
  }

  const rl = await (deps?.checkRateLimitFn ?? checkRateLimit)(
    `apikey:${keyRow.id}`,
    PER_KEY_RATE_LIMIT
  );
  if (!rl.allowed) {
    return {
      ok: false,
      response: apiError(429, "RATE_LIMITED", "API key rate limit exceeded.", {
        "Retry-After": String(
          Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))
        ),
      }),
    };
  }

  const quota = await (deps?.consumeQuotaFn ?? consumeUsageQuota)(
    keyRow.organizationId,
    "api_requests",
    entitlements.limits.apiRequestsPerMonth,
    1,
    db
  );
  if (!quota.allowed) {
    return {
      ok: false,
      response: apiError(
        429,
        "QUOTA_EXCEEDED",
        "Monthly API request quota exceeded."
      ),
    };
  }

  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, keyRow.id));

  return {
    ok: true,
    context: {
      keyId: keyRow.id,
      organizationId: keyRow.organizationId,
      scopes: keyRow.scopes,
    },
  };
}
