"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { magicLinkSchema, signInSchema } from "../schemas";

type SignInValues = z.infer<typeof signInSchema>;
type MagicLinkValues = z.infer<typeof magicLinkSchema>;

interface SignInFormProps {
  redirectTo: string;
  oauthEnabled: { google: boolean; github: boolean };
}

export function SignInForm({ redirectTo, oauthEnabled }: SignInFormProps) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"password" | "magic">("password");
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const passwordForm = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const magicForm = useForm<MagicLinkValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });

  async function onPasswordSubmit(values: SignInValues) {
    setErrorMessage(null);
    setStatusMessage(null);

    const { error } = await authClient.signIn.email({
      email: values.email,
      password: values.password,
      callbackURL: redirectTo,
    });

    if (error) {
      // Generic message to avoid account enumeration
      setErrorMessage("Invalid email or password, or email not verified.");
      return;
    }

    router.push(redirectTo);
    router.refresh();
  }

  async function onMagicSubmit(values: MagicLinkValues) {
    setErrorMessage(null);
    setStatusMessage(null);

    await authClient.signIn.magicLink({
      email: values.email,
      callbackURL: redirectTo,
    });

    // Always show generic confirmation to prevent account enumeration
    setStatusMessage(
      "If an account exists for that email, a sign-in link has been sent."
    );
  }

  async function onPasskeySignIn() {
    setErrorMessage(null);
    const { error } = await authClient.signIn.passkey();
    if (error) {
      setErrorMessage("Passkey sign-in could not be completed.");
      return;
    }
    router.push(redirectTo);
    router.refresh();
  }

  async function onOAuthSignIn(provider: "google" | "github") {
    setErrorMessage(null);
    await authClient.signIn.social({
      provider,
      callbackURL: redirectTo,
    });
  }

  return (
    <div className="space-y-5">
      {errorMessage ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {errorMessage}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="border-border bg-muted text-foreground rounded-md border px-3 py-2 text-sm"
        >
          {statusMessage}
        </div>
      ) : null}

      {mode === "password" ? (
        <form
          onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="signin-email">Email</Label>
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              {...passwordForm.register("email")}
            />
            {passwordForm.formState.errors.email ? (
              <p className="text-destructive text-xs">
                {passwordForm.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="signin-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              {...passwordForm.register("password")}
            />
            {passwordForm.formState.errors.password ? (
              <p className="text-destructive text-xs">
                {passwordForm.formState.errors.password.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={passwordForm.formState.isSubmitting}
          >
            {passwordForm.formState.isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={magicForm.handleSubmit(onMagicSubmit)}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="magic-email">Email</Label>
            <Input
              id="magic-email"
              type="email"
              autoComplete="email"
              {...magicForm.register("email")}
            />
            {magicForm.formState.errors.email ? (
              <p className="text-destructive text-xs">
                {magicForm.formState.errors.email.message}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={magicForm.formState.isSubmitting}
          >
            {magicForm.formState.isSubmitting
              ? "Sending link..."
              : "Send magic link"}
          </Button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setMode(mode === "password" ? "magic" : "password")}
        >
          <Mail className="h-4 w-4" />
          {mode === "password" ? "Magic link" : "Use password"}
        </Button>

        <Button type="button" variant="outline" onClick={onPasskeySignIn}>
          <KeyRound className="h-4 w-4" />
          Passkey
        </Button>
      </div>

      {oauthEnabled.google || oauthEnabled.github ? (
        <div className="border-border space-y-2 border-t pt-4">
          <p className="text-muted-foreground text-center text-xs">
            Or continue with
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {oauthEnabled.google ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOAuthSignIn("google")}
              >
                Google
              </Button>
            ) : null}
            {oauthEnabled.github ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOAuthSignIn("github")}
              >
                GitHub
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className="text-muted-foreground text-center text-sm">
        Don&apos;t have an account?{" "}
        <Link
          href="/sign-up"
          className="text-foreground font-medium underline underline-offset-4"
        >
          Sign up
        </Link>
      </p>
    </div>
  );
}
