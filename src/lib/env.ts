import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url({
    message:
      "NEXT_PUBLIC_APP_URL must be a valid URL (e.g. http://localhost:3000)",
  }),
  DATABASE_URL: z
    .string()
    .min(
      1,
      "DATABASE_URL is required (e.g. postgresql://postgres:postgres@localhost:5432/launchkit)"
    ),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Env = z.infer<typeof serverEnvSchema>;

/**
 * Parses and validates environment variables against the strict Zod schema.
 * Throws a descriptive error listing every missing or invalid variable.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv): Env {
  const parsed = serverEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map(
        (issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`
      )
      .join("\n");

    throw new Error(
      `Invalid or missing environment variables:\n${details}\n\nCheck .env.example and ensure .env.local is configured.`
    );
  }

  return parsed.data;
}

let cachedEnv: Env | null = null;

/**
 * Returns validated environment variables, caching the result after first parse.
 */
export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
