import { NextResponse, type NextRequest } from "next/server";
import {
  renderEmailTemplate,
  type EmailTemplatePayload,
} from "@/features/notifications/emails";

const SAMPLE_PAYLOADS: Record<string, EmailTemplatePayload> = {
  verify: {
    template: "verify",
    props: { name: "Alex", url: "http://localhost:3000/verify?token=demo" },
  },
  reset: {
    template: "reset",
    props: {
      name: "Alex",
      url: "http://localhost:3000/reset-password?token=demo",
    },
  },
  "magic-link": {
    template: "magic-link",
    props: {
      url: "http://localhost:3000/api/auth/magic-link/verify?token=demo",
    },
  },
  invite: {
    template: "invite",
    props: {
      inviterName: "Jordan",
      organizationName: "Acme Corp",
      role: "admin",
      url: "http://localhost:3000/invite/demo",
    },
  },
  welcome: {
    template: "welcome",
    props: { name: "Alex", appUrl: "http://localhost:3000/app" },
  },
  "trial-ending": {
    template: "trial-ending",
    props: {
      organizationName: "Acme Corp",
      daysLeft: 3,
      billingUrl: "http://localhost:3000/app/acme/billing",
    },
  },
  "payment-succeeded": {
    template: "payment-succeeded",
    props: {
      organizationName: "Acme Corp",
      amountFormatted: "$15.00",
      billingUrl: "http://localhost:3000/app/acme/billing",
    },
  },
  "payment-failed": {
    template: "payment-failed",
    props: {
      organizationName: "Acme Corp",
      billingUrl: "http://localhost:3000/app/acme/billing",
    },
  },
  "plan-changed": {
    template: "plan-changed",
    props: {
      organizationName: "Acme Corp",
      planName: "Pro",
      billingUrl: "http://localhost:3000/app/acme/billing",
    },
  },
  "security-alert": {
    template: "security-alert",
    props: {
      name: "Alex",
      eventSummary: "New sign-in from unrecognized device",
      securityUrl: "http://localhost:3000/app/account/security",
    },
  },
};

/**
 * Local development preview endpoint for React Email templates.
 * Returns 404 in production.
 */
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const templateName = req.nextUrl.searchParams.get("template") ?? "welcome";
  const payload = SAMPLE_PAYLOADS[templateName];
  if (!payload) {
    return NextResponse.json(
      {
        error: "Unknown template",
        available: Object.keys(SAMPLE_PAYLOADS),
      },
      { status: 400 }
    );
  }

  const { html } = await renderEmailTemplate(payload);
  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
