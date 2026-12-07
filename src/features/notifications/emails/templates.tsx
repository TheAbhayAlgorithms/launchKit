import * as React from "react";
import { EmailLayout } from "./layout";

export function VerifyEmail(props: { name: string; url: string }) {
  return (
    <EmailLayout
      preview="Verify your LaunchKit email address"
      heading="Verify your email"
      body={`Hi ${props.name}, confirm your email address to finish setting up your LaunchKit account.`}
      ctaLabel="Verify email"
      ctaUrl={props.url}
    />
  );
}

export function ResetPasswordEmail(props: { name: string; url: string }) {
  return (
    <EmailLayout
      preview="Reset your LaunchKit password"
      heading="Reset your password"
      body={`Hi ${props.name}, we received a request to reset your password. Use the single-use link below to choose a new password.`}
      ctaLabel="Reset password"
      ctaUrl={props.url}
    />
  );
}

export function MagicLinkEmail(props: { url: string }) {
  return (
    <EmailLayout
      preview="Your LaunchKit sign-in link"
      heading="Sign in to LaunchKit"
      body="Click the single-use link below to sign in to your workspace. This link expires shortly."
      ctaLabel="Sign in"
      ctaUrl={props.url}
    />
  );
}

export function InviteEmail(props: {
  inviterName: string;
  organizationName: string;
  role: string;
  url: string;
}) {
  return (
    <EmailLayout
      preview={`You're invited to join ${props.organizationName}`}
      heading={`Join ${props.organizationName}`}
      body={`${props.inviterName} invited you to join ${props.organizationName} as ${props.role}.`}
      ctaLabel="View invitation"
      ctaUrl={props.url}
    />
  );
}

export function WelcomeEmail(props: { name: string; appUrl: string }) {
  return (
    <EmailLayout
      preview="Welcome to LaunchKit"
      heading={`Welcome, ${props.name}`}
      body="Your email is verified and your LaunchKit account is ready. Create or join an organization workspace to get started."
      ctaLabel="Open LaunchKit"
      ctaUrl={props.appUrl}
    />
  );
}

export function TrialEndingEmail(props: {
  organizationName: string;
  daysLeft: number;
  billingUrl: string;
}) {
  return (
    <EmailLayout
      preview={`Your ${props.organizationName} trial ends in ${props.daysLeft} day(s)`}
      heading="Your trial is ending soon"
      body={`The trial for ${props.organizationName} ends in ${props.daysLeft} day(s). Add a payment method to keep your paid features active.`}
      ctaLabel="Manage billing"
      ctaUrl={props.billingUrl}
    />
  );
}

export function PaymentSucceededEmail(props: {
  organizationName: string;
  amountFormatted: string;
  billingUrl: string;
}) {
  return (
    <EmailLayout
      preview={`Payment received for ${props.organizationName}`}
      heading="Payment succeeded"
      body={`We received your payment of ${props.amountFormatted} for ${props.organizationName}. Thank you for your business.`}
      ctaLabel="View invoices"
      ctaUrl={props.billingUrl}
    />
  );
}

export function PaymentFailedEmail(props: {
  organizationName: string;
  billingUrl: string;
}) {
  return (
    <EmailLayout
      preview={`Action required: payment failed for ${props.organizationName}`}
      heading="Payment failed"
      body={`A recent payment for ${props.organizationName} failed. Please update your payment method to avoid service interruption.`}
      ctaLabel="Update payment method"
      ctaUrl={props.billingUrl}
    />
  );
}

export function PlanChangedEmail(props: {
  organizationName: string;
  planName: string;
  billingUrl: string;
}) {
  return (
    <EmailLayout
      preview={`${props.organizationName} plan updated to ${props.planName}`}
      heading="Subscription plan changed"
      body={`${props.organizationName} is now on the ${props.planName} plan.`}
      ctaLabel="View billing"
      ctaUrl={props.billingUrl}
    />
  );
}

export function SecurityAlertEmail(props: {
  name: string;
  eventSummary: string;
  securityUrl: string;
}) {
  return (
    <EmailLayout
      preview={`Security alert: ${props.eventSummary}`}
      heading="Security alert"
      body={`Hi ${props.name}, we detected the following security event on your account: ${props.eventSummary}. If this wasn't you, revoke your sessions immediately.`}
      ctaLabel="Review security"
      ctaUrl={props.securityUrl}
    />
  );
}
