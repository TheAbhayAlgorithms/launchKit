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
      "DATABASE_URL is required (e.g. postgresql://postgres:postgres@localhost:5434/launchkit)"
    ),
  DIRECT_URL: z.string().optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(
      32,
      "BETTER_AUTH_SECRET must be at least 32 characters (generate with: openssl rand -base64 32)"
    ),
  BETTER_AUTH_URL: z
    .string()
    .url({
      message:
        "BETTER_AUTH_URL must be a valid URL (e.g. http://localhost:3000)",
    })
    .optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z
    .string()
    .refine(
      (val) =>
        !val ||
        val.startsWith("sk_test_") ||
        process.env.NODE_ENV === "production",
      "STRIPE_SECRET_KEY must be a test-mode key (sk_test_...) in non-production environments"
    )
    .optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRO_MONTHLY_PRICE_ID: z.string().optional(),
  STRIPE_PRO_YEARLY_PRICE_ID: z.string().optional(),
  STRIPE_BUSINESS_MONTHLY_PRICE_ID: z.string().optional(),
  STRIPE_BUSINESS_YEARLY_PRICE_ID: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("LaunchKit <noreply@launchkit.local>"),
  ENCRYPTION_KEY: z.string().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Env = z.infer<typeof serverEnvSchema>;

/**
 * Parses and validates environment variables against the strict Zod schema.
 * Throws a descriptive error listing every missing or invalid variable.
 */
export function parseEnv(rawEnv: NodeJS.ProcessEnv): Env {
  const normalizedEnv: NodeJS.ProcessEnv = {
    ...rawEnv,
    NEXT_PUBLIC_APP_URL:
      rawEnv.NEXT_PUBLIC_APP_URL ||
      (rawEnv.VERCEL_URL ? `https://${rawEnv.VERCEL_URL}` : undefined),
  };

  const parsed = serverEnvSchema.safeParse(normalizedEnv);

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
