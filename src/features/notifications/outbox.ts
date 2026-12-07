import { and, asc, eq, lte } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { jobOutbox } from "@/db/schema";
import { deliverEmailOrThrow, type EmailTransport } from "@/lib/email";
import { logger } from "@/lib/logger";

const MAX_ATTEMPTS = 5;

export interface EnqueueEmailJobInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey: string;
}

/**
 * Enqueues an email job in `job_outbox` with an idempotency key.
 * Never throws on provider issues; safe to call during sign-up or webhooks.
 */
export async function enqueueEmailJob(
  input: EnqueueEmailJobInput,
  dbOverride?: Database
): Promise<void> {
  const db = dbOverride ?? getDb();
  await db
    .insert(jobOutbox)
    .values({
      jobType: "email",
      idempotencyKey: input.idempotencyKey,
      payload: {
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      },
      status: "pending",
      attempts: 0,
      nextRunAt: new Date(),
    })
    .onConflictDoNothing({ target: jobOutbox.idempotencyKey });
}

/**
 * Processes due `job_outbox` email jobs with exponential backoff retries.
 */
export async function processEmailOutboxJobs(
  transportOverride?: EmailTransport,
  dbOverride?: Database
): Promise<{ processed: number; succeeded: number; failed: number }> {
  const db = dbOverride ?? getDb();
  const now = new Date();

  const dueJobs = await db
    .select()
    .from(jobOutbox)
    .where(
      and(
        eq(jobOutbox.jobType, "email"),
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
      to?: string;
      subject?: string;
      text?: string;
      html?: string;
    };

    try {
      await deliverEmailOrThrow(
        {
          to: String(payload.to ?? ""),
          subject: String(payload.subject ?? ""),
          text: String(payload.text ?? ""),
          html: payload.html ? String(payload.html) : undefined,
        },
        transportOverride
      );

      await db
        .update(jobOutbox)
        .set({ status: "completed", lastError: null })
        .where(eq(jobOutbox.id, job.id));

      succeeded += 1;
    } catch (err) {
      const nextAttempts = job.attempts + 1;
      const exhausted = nextAttempts >= MAX_ATTEMPTS;
      const backoffMs = Math.min(60 * 60 * 1000, 15_000 * 2 ** job.attempts);
      const message = err instanceof Error ? err.message : "Unknown job error";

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
      logger.warn("Email outbox job failed; scheduled retry or marked failed", {
        jobId: job.id,
        attempts: nextAttempts,
        exhausted,
        error: message,
      });
    }
  }

  return { processed, succeeded, failed };
}
