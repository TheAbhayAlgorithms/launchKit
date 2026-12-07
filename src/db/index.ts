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
    const usesPooler = DATABASE_URL.includes("pooler");
    globalForDb.postgresClient = postgres(DATABASE_URL, {
      max: isServerless ? 3 : 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: !(isServerless || usesPooler),
    });
  }

  return drizzle(globalForDb.postgresClient, { schema });
}

export type Database = ReturnType<typeof getDb>;
