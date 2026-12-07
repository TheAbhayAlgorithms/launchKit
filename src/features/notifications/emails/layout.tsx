import * as React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

interface EmailLayoutProps {
  preview: string;
  heading: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}

export function EmailLayout({
  preview,
  heading,
  body,
  ctaLabel,
  ctaUrl,
  footerNote = "You received this email because of your account activity on LaunchKit.",
}: EmailLayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.brand}>LaunchKit</Text>
          <Heading style={styles.heading}>{heading}</Heading>
          <Text style={styles.paragraph}>{body}</Text>
          {ctaLabel && ctaUrl ? (
            <Section style={styles.ctaWrap}>
              <Button href={ctaUrl} style={styles.button}>
                {ctaLabel}
              </Button>
            </Section>
          ) : null}
          <Hr style={styles.hr} />
          <Text style={styles.footer}>{footerNote}</Text>
        </Container>
      </Body>
    </Html>
  );
}

const styles = {
  body: {
    backgroundColor: "#f8fafc",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    margin: 0,
    padding: "32px 16px",
  },
  container: {
    backgroundColor: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    maxWidth: "520px",
    margin: "0 auto",
    padding: "32px",
  },
  brand: {
    color: "#64748b",
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    margin: "0 0 12px",
  },
  heading: {
    color: "#0f172a",
    fontSize: "20px",
    fontWeight: 600,
    margin: "0 0 12px",
  },
  paragraph: {
    color: "#334155",
    fontSize: "14px",
    lineHeight: "22px",
    margin: "0 0 20px",
  },
  ctaWrap: {
    margin: "24px 0",
  },
  button: {
    backgroundColor: "#0f172a",
    borderRadius: "6px",
    color: "#ffffff",
    display: "inline-block",
    fontSize: "14px",
    fontWeight: 600,
    padding: "10px 20px",
    textDecoration: "none",
  },
  hr: {
    borderColor: "#e2e8f0",
    margin: "24px 0",
  },
  footer: {
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "18px",
    margin: 0,
  },
};
