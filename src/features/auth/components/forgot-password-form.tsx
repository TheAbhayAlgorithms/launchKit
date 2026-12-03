"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { forgotPasswordSchema } from "../schemas";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = React.useState(false);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    await authClient.requestPasswordReset({
      email: values.email,
      redirectTo: "/reset-password",
    });

    // Always show generic response to prevent account enumeration
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="border-border bg-muted text-foreground rounded-md border px-3 py-3 text-sm"
        >
          If an account exists for that email address, a password reset link has
          been sent.
        </div>
        <Link href="/sign-in" className="block">
          <Button type="button" variant="outline" className="w-full">
            Back to sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Email</Label>
        <Input
          id="forgot-email"
          type="email"
          autoComplete="email"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-destructive text-xs">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? "Sending..." : "Send reset link"}
      </Button>

      <p className="text-muted-foreground text-center text-sm">
        <Link
          href="/sign-in"
          className="text-foreground font-medium underline underline-offset-4"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
