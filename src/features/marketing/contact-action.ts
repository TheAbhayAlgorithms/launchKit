"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";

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

  let ip = "unknown";
  try {
    const hdrs = await headers();
    ip =
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      hdrs.get("x-real-ip") ??
      "unknown";
  } catch {
    // Outside request context
  }

  const rl = await checkRateLimit(`contact:${ip}`, {
    maxRequests: 5,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Too many contact requests. Please try again later.",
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
