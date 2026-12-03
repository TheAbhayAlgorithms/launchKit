import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { checkRateLimit } from "../rate-limit";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("rate-limit (PostgreSQL integration)", () => {
  it("enforces maxRequests and blocks excess calls", async () => {
    const key = `test:ratelimit:${Date.now()}`;
    const db = getDb();

    const r1 = await checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 });
    const r2 = await checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 });
    const r3 = await checkRateLimit(key, { maxRequests: 2, windowMs: 60_000 });

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);

    await db.delete(rateLimits).where(eq(rateLimits.key, key));
  });
});
