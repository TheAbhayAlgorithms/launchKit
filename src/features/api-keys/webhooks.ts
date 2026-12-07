import crypto from "node:crypto";
import { and, asc, eq, lte } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { jobOutbox, outgoingWebhooks } from "@/db/schema";
import { logger } from "@/lib/logger";
import { decryptSecret, signWebhookPayload } from "./crypto";
import { validateWebhookUrl } from "./ssrf";

const MAX_ATTEMPTS = 5;

/**
 * Enqueues signed outgoing webhook deliveries for an organization event.
 */
export async function enqueueOutgoingWebhookEvent(
  organizationId: string,
  eventType: string,
  data: Record<string, unknown>,
  dbOverride?: Database
): Promise<void> {
  const db = dbOverride ?? getDb();
  const hooks = await db
    .select()
    .from(outgoingWebhooks)
    .where(
      and(
        eq(outgoingWebhooks.organizationId, organizationId),
        eq(outgoingWebhooks.enabled, true)
      )
    );

  const eventId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  for (const hook of hooks) {
    if (
      hook.events.length > 0 &&
      !hook.events.includes("*") &&
      !hook.events.includes(eventType)
    ) {
      continue;
    }

    await db
      .insert(jobOutbox)
      .values({
        jobType: "outgoing_webhook",
        idempotencyKey: `webhook:${hook.id}:${eventId}`,
        payload: {
          webhookId: hook.id,
          url: hook.url,
          secretEncrypted: hook.secretEncrypted,
          body: {
            id: eventId,
            type: eventType,
            createdAt,
            data,
          },
        },
        status: "pending",
        attempts: 0,
        nextRunAt: new Date(),
      })
      .onConflictDoNothing({ target: jobOutbox.idempotencyKey });
  }
}

/**
 * Processes due `outgoing_webhook` jobs with SSRF re-validation, HMAC signing,
 * and exponential backoff retries.
 */
export async function processOutgoingWebhookJobs(
  dbOverride?: Database
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const db = dbOverride ?? getDb();
  const now = new Date();

  const dueJobs = await db
    .select()
    .from(jobOutbox)
    .where(
      and(
        eq(jobOutbox.jobType, "outgoing_webhook"),
        eq(jobOutbox.status, "pending"),
        lte(jobOutbox.nextRunAt, now)
      )
    )
    .orderBy(asc(jobOutbox.nextRunAt))
    .limit(25);

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const job of dueJobs) {
    processed += 1;
    const payload = job.payload as {
      url?: string;
      secretEncrypted?: string;
      body?: Record<string, unknown>;
    };

    try {
      const targetUrl = await validateWebhookUrl(String(payload.url ?? ""));
      const secret = decryptSecret(String(payload.secretEncrypted ?? ""));
      const rawBody = JSON.stringify(payload.body ?? {});
      const ts = Math.floor(Date.now() / 1000);
      const signature = signWebhookPayload(secret, ts, rawBody);

      const response = await fetch(targetUrl.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-LaunchKit-Signature": signature,
        },
        body: rawBody,
        redirect: "manual",
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        throw new Error(`Webhook endpoint returned HTTP ${response.status}`);
      }

      await db
        .update(jobOutbox)
        .set({ status: "completed", lastError: null })
        .where(eq(jobOutbox.id, job.id));

      succeeded += 1;
    } catch (err) {
      const nextAttempts = job.attempts + 1;
      const exhausted = nextAttempts >= MAX_ATTEMPTS;
      const backoffMs = Math.min(60 * 60 * 1000, 15_000 * 2 ** job.attempts);
      const message = err instanceof Error ? err.message : "Delivery failed";

      await db
        .update(jobOutbox)
        .set({
          attempts: nextAttempts,
          status: exhausted ? "failed" : "pending",
          lastError: message,
          nextRunAt: new Date(Date.now() + backoffMs),
        })
        .where(eq(jobOutbox.id, job.id));

      failed += 1;
      logger.warn("Outgoing webhook delivery failed", {
        jobId: job.id,
        attempts: nextAttempts,
        error: message,
      });
    }
  }

  return { processed, succeeded, failed };
}
