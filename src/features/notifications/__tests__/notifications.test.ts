import { describe, expect, it, vi } from "vitest";
import { renderEmailTemplate, type EmailTemplatePayload } from "../emails";
import { sendEmail, sendTemplateEmail, type EmailTransport } from "@/lib/email";

const mockRequireVerifiedUser = vi.fn();
vi.mock("@/lib/auth-guards", () => ({
  requireVerifiedUser: () => mockRequireVerifiedUser(),
}));

import { markNotificationReadAction } from "../actions";

const ALL_TEMPLATES: EmailTemplatePayload[] = [
  {
    template: "verify",
    props: { name: "Alex", url: "https://example.com/verify" },
  },
  {
    template: "reset",
    props: { name: "Alex", url: "https://example.com/reset" },
  },
  {
    template: "magic-link",
    props: { url: "https://example.com/magic" },
  },
  {
    template: "invite",
    props: {
      inviterName: "Jordan",
      organizationName: "Acme",
      role: "admin",
      url: "https://example.com/invite/1",
    },
  },
  {
    template: "welcome",
    props: { name: "Alex", appUrl: "https://example.com/app" },
  },
  {
    template: "trial-ending",
    props: {
      organizationName: "Acme",
      daysLeft: 3,
      billingUrl: "https://example.com/billing",
    },
  },
  {
    template: "payment-succeeded",
    props: {
      organizationName: "Acme",
      amountFormatted: "$15.00",
      billingUrl: "https://example.com/billing",
    },
  },
  {
    template: "payment-failed",
    props: {
      organizationName: "Acme",
      billingUrl: "https://example.com/billing",
    },
  },
  {
    template: "plan-changed",
    props: {
      organizationName: "Acme",
      planName: "Business",
      billingUrl: "https://example.com/billing",
    },
  },
  {
    template: "security-alert",
    props: {
      name: "Alex",
      eventSummary: "2FA disabled",
      securityUrl: "https://example.com/security",
    },
  },
];

describe("React Email templates", () => {
  it.each(ALL_TEMPLATES)(
    "renders $template template to HTML and plain text",
    async (payload) => {
      const rendered = await renderEmailTemplate(payload);
      expect(rendered.subject.length).toBeGreaterThan(3);
      expect(rendered.html).toContain("LaunchKit");
      expect(rendered.text.length).toBeGreaterThan(10);
    }
  );
});

describe("Email outage resilience & authorization", () => {
  it("does not throw when the email provider experiences an outage", async () => {
    const failingTransport: EmailTransport = {
      send: async () => {
        throw new Error("Resend 503 Service Unavailable");
      },
    };

    const rawResult = await sendEmail(
      { to: "a@b.com", subject: "Test", text: "Hello" },
      failingTransport
    );
    expect(rawResult.ok).toBe(false);
    expect(rawResult.error).toContain("503");

    const tplResult = await sendTemplateEmail(
      "a@b.com",
      {
        template: "welcome",
        props: { name: "Alex", appUrl: "http://localhost:3000" },
      },
      failingTransport
    );
    expect(tplResult.ok).toBe(false);
  });

  it("rejects anonymous callers on markNotificationReadAction (negative auth test)", async () => {
    mockRequireVerifiedUser.mockRejectedValueOnce(new Error("Unauthorized"));

    await expect(
      markNotificationReadAction({
        notificationId: "11111111-1111-4111-8111-111111111111",
      })
    ).rejects.toThrow(/Unauthorized/);
  });
});
