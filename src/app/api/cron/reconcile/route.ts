import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getBillingProvider } from "@/lib/billing";
import { getEnv } from "@/lib/env";
import { reconcileBillingDrift } from "@/features/billing/webhooks";
import { purgeExpiredAuditLogs } from "@/features/audit-log/retention";

export const dynamic = "force-dynamic";

function isAuthorizedCron(authHeader: string | null, secret: string): boolean {
  if (!authHeader?.startsWith("Bearer ")) {
    return false;
  }
  const token = authHeader.slice("Bearer ".length);
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function handleCronReconcile(req: NextRequest) {
  const env = getEnv();
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 500 }
    );
  }

  if (!isAuthorizedCron(req.headers.get("authorization"), env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [billingSummary, retentionSummary] = await Promise.all([
    reconcileBillingDrift(getBillingProvider()),
    purgeExpiredAuditLogs(),
  ]);
  return NextResponse.json({
    ok: true,
    billing: billingSummary,
    auditRetention: retentionSummary,
  });
}

/**
 * Vercel Cron triggers GET; manual/external schedulers may use GET or POST.
 */
export async function GET(req: NextRequest) {
  return handleCronReconcile(req);
}

export async function POST(req: NextRequest) {
  return handleCronReconcile(req);
}
