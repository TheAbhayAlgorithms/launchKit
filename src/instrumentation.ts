import { getEnv } from "@/lib/env";

/**
 * Validates server environment variables at server startup (Node.js runtime),
 * without blocking static page generation during `next build`.
 */
export function register() {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    getEnv();
  }
}
