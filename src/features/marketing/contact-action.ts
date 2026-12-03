"use server";

import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(2000),
});

export async function submitContactAction(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid contact submission.",
    };
  }

  await sendEmail({
    to: "support@launchkit.local",
    subject: `Contact request from ${parsed.data.name}`,
    text: `From: ${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
  });

  logger.info("Contact form submitted", { senderEmail: parsed.data.email });
  return { ok: true };
}
