import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

/**
 * Checks and increments a fixed-window rate limit counter in PostgreSQL atomically.
 */
export async function checkRateLimit(
  key: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const db = getDb();
  const now = new Date();
  const nextReset = new Date(now.getTime() + config.windowMs);

  const nowIso = now.toISOString();
  const nextResetIso = nextReset.toISOString();

  const [row] = await db
    .insert(rateLimits)
    .values({
      key,
      count: 1,
      windowResetAt: nextReset,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE
          WHEN ${rateLimits.windowResetAt} <= ${nowIso}::timestamptz THEN 1
          ELSE ${rateLimits.count} + 1
        END`,
        windowResetAt: sql`CASE
          WHEN ${rateLimits.windowResetAt} <= ${nowIso}::timestamptz THEN ${nextResetIso}::timestamptz
          ELSE ${rateLimits.windowResetAt}
        END`,
      },
    })
    .returning();

  if (!row) {
    return {
      allowed: true,
      remaining: config.maxRequests - 1,
      resetAt: nextReset,
    };
  }

  const allowed = row.count <= config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - row.count);

  return {
    allowed,
    remaining,
    resetAt: row.windowResetAt,
  };
}
