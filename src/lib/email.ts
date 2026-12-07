import { Resend } from "resend";
import {
  renderEmailTemplate,
  type EmailTemplatePayload,
} from "@/features/notifications/emails";
import { logger } from "./logger";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailTransport {
  send(input: SendEmailInput): Promise<void>;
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
 * Sends an email via Resend (when RESEND_API_KEY is set) or structured console transport.
 * Throws on transport error so outbox workers can retry; use `sendEmailSafe()` in user-facing flows.
 */
export async function deliverEmailOrThrow(
  input: SendEmailInput,
  transportOverride?: EmailTransport
): Promise<void> {
  for (const listener of testListeners) {
    listener(input);
  }

  if (transportOverride) {
    await transportOverride.send(input);
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "LaunchKit <noreply@launchkit.local>";

  if (apiKey) {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    if (error) {
      throw new Error(error.message || "Resend delivery failed");
    }
    return;
  }

  logger.info("Email dispatched (console transport)", {
    to: input.to,
    subject: input.subject,
    preview: input.text,
  });
}

/**
 * Resilient email helper that never throws to callers (e.g. sign-up or webhooks)
 * even if the email provider experiences an outage.
 */
export async function sendEmail(
  input: SendEmailInput,
  transportOverride?: EmailTransport
): Promise<{ ok: boolean; error?: string }> {
  try {
    await deliverEmailOrThrow(input, transportOverride);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    logger.error("Email delivery failed (non-fatal)", {
      to: input.to,
      subject: input.subject,
      error: message,
    });
    return { ok: false, error: message };
  }
}

/**
 * Renders a React Email template and delivers it safely without breaking caller flows.
 */
export async function sendTemplateEmail(
  to: string,
  payload: EmailTemplatePayload,
  transportOverride?: EmailTransport
): Promise<{ ok: boolean; error?: string }> {
  try {
    const rendered = await renderEmailTemplate(payload);
    return await sendEmail(
      {
        to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      },
      transportOverride
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Template render error";
    logger.error("Template email failed (non-fatal)", {
      to,
      template: payload.template,
      error: message,
    });
    return { ok: false, error: message };
  }
}
