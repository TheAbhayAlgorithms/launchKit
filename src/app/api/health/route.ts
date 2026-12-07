import { NextResponse } from "next/server";

/**
 * Liveness probe endpoint.
 */
export function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
