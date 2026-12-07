import { getEnv } from "@/lib/env";

/**
 * Validates server environment variables at server startup (Node.js runtime).
 * Logs a clear error if required variables are missing so /api/health and static
 * marketing pages remain reachable while runtime routes fail fast with details.
 */
export function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    try {
      getEnv();
    } catch (err) {
      console.error(
        "[startup] Environment validation failed:",
        err instanceof Error ? err.message : err
      );
    }
  }
}
