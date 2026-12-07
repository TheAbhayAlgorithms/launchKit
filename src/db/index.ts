import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/lib/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  postgresClient: postgres.Sql | undefined;
};

/**
 * Creates or returns the singleton PostgreSQL client and Drizzle ORM instance.
 */
export function getDb() {
  if (!globalForDb.postgresClient) {
    const { DATABASE_URL } = getEnv();
    const isServerless = process.env.VERCEL === "1";
    const usesPooler =
      DATABASE_URL.includes("pooler") ||
      DATABASE_URL.includes(":6543") ||
      DATABASE_URL.includes("pgbouncer=true");
    const isSupabase =
      DATABASE_URL.includes("supabase.com") ||
      DATABASE_URL.includes("supabase.co");
    globalForDb.postgresClient = postgres(DATABASE_URL, {
      max: isServerless ? 3 : 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: !(isServerless || usesPooler),
      ...(isSupabase ? { ssl: "require" as const } : {}),
    });
  }

  return drizzle(globalForDb.postgresClient, { schema });
}

export type Database = ReturnType<typeof getDb>;
