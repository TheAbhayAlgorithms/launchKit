"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { twoFactorCodeSchema } from "../schemas";

type TwoFactorValues = z.infer<typeof twoFactorCodeSchema>;

export function TwoFactorForm() {
  const router = useRouter();
  const [useBackup, setUseBackup] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const form = useForm<TwoFactorValues>({
    resolver: zodResolver(twoFactorCodeSchema),
    defaultValues: { code: "" },
  });

  async function onSubmit(values: TwoFactorValues) {
    setErrorMessage(null);

    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code: values.code })
      : await authClient.twoFactor.verifyTotp({ code: values.code });

    if (error) {
      setErrorMessage("Invalid verification code. Please try again.");
      return;
    }

    router.push("/app");
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      {errorMessage ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="totp-code">
          {useBackup ? "Backup code" : "Authenticator code"}
        </Label>
        <Input
          id="totp-code"
          type="text"
          inputMode={useBackup ? "text" : "numeric"}
          autoComplete="one-time-code"
          placeholder={useBackup ? "xxxx-xxxx" : "123456"}
          {...form.register("code")}
        />
        {form.formState.errors.code ? (
          <p className="text-destructive text-xs">
            {form.formState.errors.code.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? "Verifying..." : "Verify"}
      </Button>

      <Button
        type="button"
        variant="ghost"
        className="w-full"
        onClick={() => {
          setUseBackup(!useBackup);
          form.reset();
        }}
      >
        {useBackup ? "Use authenticator app" : "Use a backup code instead"}
      </Button>
    </form>
  );
}
