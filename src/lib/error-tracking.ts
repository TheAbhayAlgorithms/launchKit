import { logger } from "./logger";

export interface ErrorContext {
  requestId?: string;
  organizationId?: string;
  userId?: string;
  route?: string;
  extra?: Record<string, unknown>;
}

/**
 * Captures and logs unexpected exceptions with correlation context.
 * Ready to forward to Sentry / OpenTelemetry when SENTRY_DSN is configured.
 */
export function captureException(error: unknown, context?: ErrorContext): void {
  logger.error("Captured unhandled exception", {
    error,
    ...context,
  });
}
