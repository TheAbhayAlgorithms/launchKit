import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { processEmailOutboxJobs } from "@/features/notifications/outbox";
import { processOutgoingWebhookJobs } from "@/features/api-keys/webhooks";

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

async function handleCronJobs(req: NextRequest) {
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

  const [emailSummary, webhookSummary] = await Promise.all([
    processEmailOutboxJobs(),
    processOutgoingWebhookJobs(),
  ]);
  return NextResponse.json({
    ok: true,
    email: emailSummary,
    webhooks: webhookSummary,
  });
}

/**
 * Vercel Cron triggers GET; manual/external schedulers may use GET or POST.
 */
export async function GET(req: NextRequest) {
  return handleCronJobs(req);
}

export async function POST(req: NextRequest) {
  return handleCronJobs(req);
}
