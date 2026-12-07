import { sql } from "drizzle-orm";
import { getDb } from "./index";
import { getEnv } from "../lib/env";
import { logger } from "../lib/logger";

function assertLocalDatabase(databaseUrl: string): void {
  const parsed = new URL(databaseUrl);
  const isLocalHost =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "postgres";

  if (process.env.NODE_ENV === "production" || !isLocalHost) {
    throw new Error(
      `Refusing to reset non-local or production database (host: ${parsed.hostname}, NODE_ENV: ${process.env.NODE_ENV})`
    );
  }
}

/**
 * Truncates all application tables in local development/test environments only.
 */
async function resetLocalDatabase() {
  const { DATABASE_URL } = getEnv();
  assertLocalDatabase(DATABASE_URL);

  const db = getDb();
  await db.execute(sql`
    TRUNCATE TABLE
      api_idempotency_keys,
      notification_preferences,
      rate_limits,
      job_outbox,
      notifications,
      audit_logs,
      projects,
      outgoing_webhooks,
      api_keys,
      entitlement_overrides,
      usage_records,
      webhook_events,
      subscriptions,
      billing_customers,
      invitations,
      members,
      organizations,
      passkeys,
      two_factors,
      verifications,
      accounts,
      sessions,
      users
    RESTART IDENTITY CASCADE;
  `);

  logger.info("Local database reset completed");
}

resetLocalDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error("Local database reset failed", { error: err });
    process.exit(1);
  });
