import * as React from "react";
import { render } from "@react-email/render";
import {
  InviteEmail,
  MagicLinkEmail,
  PaymentFailedEmail,
  PaymentSucceededEmail,
  PlanChangedEmail,
  ResetPasswordEmail,
  SecurityAlertEmail,
  TrialEndingEmail,
  VerifyEmail,
  WelcomeEmail,
} from "./templates";

export type EmailTemplatePayload =
  | { template: "verify"; props: { name: string; url: string } }
  | { template: "reset"; props: { name: string; url: string } }
  | { template: "magic-link"; props: { url: string } }
  | {
      template: "invite";
      props: {
        inviterName: string;
        organizationName: string;
        role: string;
        url: string;
      };
    }
  | { template: "welcome"; props: { name: string; appUrl: string } }
  | {
      template: "trial-ending";
      props: { organizationName: string; daysLeft: number; billingUrl: string };
    }
  | {
      template: "payment-succeeded";
      props: {
        organizationName: string;
        amountFormatted: string;
        billingUrl: string;
      };
    }
  | {
      template: "payment-failed";
      props: { organizationName: string; billingUrl: string };
    }
  | {
      template: "plan-changed";
      props: { organizationName: string; planName: string; billingUrl: string };
    }
  | {
      template: "security-alert";
      props: { name: string; eventSummary: string; securityUrl: string };
    };

function buildElement(input: EmailTemplatePayload): {
  subject: string;
  element: React.ReactElement;
} {
  switch (input.template) {
    case "verify":
      return {
        subject: "Verify your LaunchKit email",
        element: React.createElement(VerifyEmail, input.props),
      };
    case "reset":
      return {
        subject: "Reset your LaunchKit password",
        element: React.createElement(ResetPasswordEmail, input.props),
      };
    case "magic-link":
      return {
        subject: "Your LaunchKit sign-in link",
        element: React.createElement(MagicLinkEmail, input.props),
      };
    case "invite":
      return {
        subject: `You're invited to join ${input.props.organizationName} on LaunchKit`,
        element: React.createElement(InviteEmail, input.props),
      };
    case "welcome":
      return {
        subject: "Welcome to LaunchKit",
        element: React.createElement(WelcomeEmail, input.props),
      };
    case "trial-ending":
      return {
        subject: `Trial ending soon for ${input.props.organizationName}`,
        element: React.createElement(TrialEndingEmail, input.props),
      };
    case "payment-succeeded":
      return {
        subject: `Payment succeeded for ${input.props.organizationName}`,
        element: React.createElement(PaymentSucceededEmail, input.props),
      };
    case "payment-failed":
      return {
        subject: `Payment failed for ${input.props.organizationName}`,
        element: React.createElement(PaymentFailedEmail, input.props),
      };
    case "plan-changed":
      return {
        subject: `Plan updated for ${input.props.organizationName}`,
        element: React.createElement(PlanChangedEmail, input.props),
      };
    case "security-alert":
      return {
        subject: `Security alert: ${input.props.eventSummary}`,
        element: React.createElement(SecurityAlertEmail, input.props),
      };
  }
}

/**
 * Renders any of the 10 React Email templates to HTML and plain text.
 */
export async function renderEmailTemplate(
  input: EmailTemplatePayload
): Promise<{ subject: string; html: string; text: string }> {
  const { subject, element } = buildElement(input);
  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);
  return { subject, html, text };
}
