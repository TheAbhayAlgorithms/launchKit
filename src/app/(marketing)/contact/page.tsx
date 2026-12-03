import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing-shell";
import { ContactForm } from "@/features/marketing/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the LaunchKit team.",
};

export default function ContactPage() {
  return (
    <MarketingShell>
      <section className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Contact</h1>
        <p className="text-muted-foreground mt-2">
          Questions about plans, architecture, or enterprise deployments? Send
          us a message.
        </p>

        <div className="border-border bg-card mt-8 rounded-lg border p-6">
          <ContactForm />
        </div>
      </section>
    </MarketingShell>
  );
}
