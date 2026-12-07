import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, type Database } from "@/db";
import { captureException } from "@/lib/error-tracking";

export const dynamic = "force-dynamic";

export async function checkReadiness(dbOverride?: Database) {
  try {
    const db = dbOverride ?? getDb();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({
      status: "ready",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    captureException(err, { route: "/api/ready" });
    return NextResponse.json(
      {
        status: "not_ready",
        database: "unreachable",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}

/**
 * Readiness probe endpoint verifying PostgreSQL connectivity.
 */
export async function GET() {
  return checkReadiness();
}
