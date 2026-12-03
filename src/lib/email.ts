import { logger } from "./logger";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

type EmailListener = (email: SendEmailInput) => void;
const testListeners = new Set<EmailListener>();

/**
 * Registers an in-process listener for sent emails (used in tests).
 */
export function onEmailSent(listener: EmailListener): () => void {
  testListeners.add(listener);
  return () => testListeners.delete(listener);
}

/**
 * Minimal email transport for Module 3 using structured console logging locally.
 * Full React Email + Resend + outbox queue is implemented in Module 11.
 */
export async function sendEmail(input: SendEmailInput): Promise<void> {
  for (const listener of testListeners) {
    listener(input);
  }

  logger.info("Email dispatched (console transport)", {
    to: input.to,
    subject: input.subject,
    preview: input.text,
  });
}
