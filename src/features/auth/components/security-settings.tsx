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
import { changeEmailSchema, changePasswordSchema } from "../schemas";

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
type ChangeEmailValues = z.infer<typeof changeEmailSchema>;

interface SessionSummary {
  id: string;
  token: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  isCurrent: boolean;
}

interface PasskeySummary {
  id: string;
  name: string | null;
  createdAt: string;
}

interface SecuritySettingsProps {
  userEmail: string;
  twoFactorEnabled: boolean;
  initialSessions: SessionSummary[];
  initialPasskeys: PasskeySummary[];
}

export function SecuritySettings({
  userEmail,
  twoFactorEnabled: initialTwoFactorEnabled,
  initialSessions,
  initialPasskeys,
}: SecuritySettingsProps) {
  const router = useRouter();
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [twoFactorEnabled, setTwoFactorEnabled] = React.useState(
    initialTwoFactorEnabled
  );
  const [totpPassword, setTotpPassword] = React.useState("");
  const [totpUri, setTotpUri] = React.useState<string | null>(null);
  const [backupCodes, setBackupCodes] = React.useState<string[]>([]);
  const [totpVerifyCode, setTotpVerifyCode] = React.useState("");

  const [sessions, setSessions] = React.useState(initialSessions);
  const [passkeys, setPasskeys] = React.useState(initialPasskeys);
  const [passkeyName, setPasskeyName] = React.useState("");

  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  const emailForm = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { newEmail: "" },
  });

  async function onChangePassword(values: ChangePasswordValues) {
    setError(null);
    setMessage(null);
    const { error: err } = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: true,
    });
    if (err) {
      setError(err.message ?? "Could not change password.");
      return;
    }
    passwordForm.reset();
    setMessage("Password updated and other sessions revoked.");
  }

  async function onChangeEmail(values: ChangeEmailValues) {
    setError(null);
    setMessage(null);
    const { error: err } = await authClient.changeEmail({
      newEmail: values.newEmail,
      callbackURL: "/app/account/security",
    });
    if (err) {
      setError(err.message ?? "Could not request email change.");
      return;
    }
    emailForm.reset();
    setMessage("Confirmation sent to verify your email change.");
  }

  async function onEnableTwoFactor() {
    setError(null);
    setMessage(null);
    const { data, error: err } = await authClient.twoFactor.enable({
      password: totpPassword,
    });
    if (err || !data || !("totpURI" in data)) {
      setError(err?.message ?? "Failed to start two-factor setup.");
      return;
    }
    setTotpUri(data.totpURI);
    setBackupCodes(data.backupCodes);
  }

  async function onVerifyTotpSetup() {
    setError(null);
    setMessage(null);
    const { error: err } = await authClient.twoFactor.verifyTotp({
      code: totpVerifyCode,
    });
    if (err) {
      setError("Invalid TOTP code. Please try again.");
      return;
    }
    setTwoFactorEnabled(true);
    setTotpUri(null);
    setTotpPassword("");
    setTotpVerifyCode("");
    setMessage("Two-factor authentication is now enabled.");
  }

  async function onDisableTwoFactor() {
    setError(null);
    setMessage(null);
    const { error: err } = await authClient.twoFactor.disable({
      password: totpPassword,
    });
    if (err) {
      setError(err.message ?? "Could not disable two-factor authentication.");
      return;
    }
    setTwoFactorEnabled(false);
    setTotpPassword("");
    setBackupCodes([]);
    setMessage("Two-factor authentication disabled.");
  }

  async function onAddPasskey() {
    setError(null);
    setMessage(null);
    const { data, error: err } = await authClient.passkey.addPasskey({
      name: passkeyName || "My Passkey",
    });
    if (err) {
      setError(err.message ?? "Could not register passkey.");
      return;
    }
    if (data) {
      setPasskeys((prev) => [
        ...prev,
        {
          id: data.id,
          name: data.name ?? "My Passkey",
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    setPasskeyName("");
    setMessage("Passkey registered.");
  }

  async function onDeletePasskey(id: string) {
    setError(null);
    const { error: err } = await authClient.passkey.deletePasskey({ id });
    if (err) {
      setError(err.message ?? "Failed to remove passkey.");
      return;
    }
    setPasskeys((prev) => prev.filter((p) => p.id !== id));
  }

  async function onRevokeSession(token: string) {
    setError(null);
    const { error: err } = await authClient.revokeSession({ token });
    if (err) {
      setError(err.message ?? "Failed to revoke session.");
      return;
    }
    setSessions((prev) => prev.filter((s) => s.token !== token));
  }

  async function onSignOutEverywhere() {
    setError(null);
    await authClient.revokeSessions();
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {error}
        </div>
      ) : null}

      {message ? (
        <div
          role="status"
          className="border-border bg-muted text-foreground rounded-md border px-4 py-3 text-sm"
        >
          {message}
        </div>
      ) : null}

      {/* Change Email */}
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Email address</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Current email:{" "}
          <span className="text-foreground font-medium">{userEmail}</span>
        </p>
        <form
          onSubmit={emailForm.handleSubmit(onChangeEmail)}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          noValidate
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="new-email">New email</Label>
            <Input
              id="new-email"
              type="email"
              {...emailForm.register("newEmail")}
            />
            {emailForm.formState.errors.newEmail ? (
              <p className="text-destructive text-xs">
                {emailForm.formState.errors.newEmail.message}
              </p>
            ) : null}
          </div>
          <Button type="submit" disabled={emailForm.formState.isSubmitting}>
            Update email
          </Button>
        </form>
      </section>

      {/* Change Password */}
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Change password</h2>
        <form
          onSubmit={passwordForm.handleSubmit(onChangePassword)}
          className="mt-4 max-w-md space-y-4"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              {...passwordForm.register("currentPassword")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              {...passwordForm.register("newPassword")}
            />
            {passwordForm.formState.errors.newPassword ? (
              <p className="text-destructive text-xs">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            ) : null}
          </div>
          <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
            Change password
          </Button>
        </form>
      </section>

      {/* Two-Factor Authentication */}
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">
          Two-factor authentication (TOTP)
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Status:{" "}
          <span className="text-foreground font-medium">
            {twoFactorEnabled ? "Enabled" : "Not enabled"}
          </span>
        </p>

        {!twoFactorEnabled && !totpUri ? (
          <div className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="totp-enable-pw">Confirm password</Label>
              <Input
                id="totp-enable-pw"
                type="password"
                value={totpPassword}
                onChange={(e) => setTotpPassword(e.target.value)}
              />
            </div>
            <Button type="button" onClick={onEnableTwoFactor}>
              Enable 2FA
            </Button>
          </div>
        ) : null}

        {totpUri ? (
          <div className="border-border bg-muted/50 mt-4 space-y-4 rounded-md border p-4">
            <p className="text-sm">
              Add this TOTP URI to your authenticator app:
            </p>
            <code className="bg-background block rounded p-2 text-xs break-all">
              {totpUri}
            </code>
            {backupCodes.length > 0 ? (
              <div>
                <p className="text-xs font-medium">
                  Save these backup codes safely:
                </p>
                <div className="mt-1 grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-4">
                  {backupCodes.map((code) => (
                    <span
                      key={code}
                      className="bg-background rounded px-2 py-1"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="flex max-w-xs gap-2">
              <Input
                type="text"
                inputMode="numeric"
                placeholder="123456"
                value={totpVerifyCode}
                onChange={(e) => setTotpVerifyCode(e.target.value)}
              />
              <Button type="button" onClick={onVerifyTotpSetup}>
                Verify
              </Button>
            </div>
          </div>
        ) : null}

        {twoFactorEnabled ? (
          <div className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="totp-disable-pw">Password to disable</Label>
              <Input
                id="totp-disable-pw"
                type="password"
                value={totpPassword}
                onChange={(e) => setTotpPassword(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="destructive"
              onClick={onDisableTwoFactor}
            >
              Disable 2FA
            </Button>
          </div>
        ) : null}
      </section>

      {/* Passkeys */}
      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Passkeys</h2>
        <div className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="passkey-name">Passkey label</Label>
            <Input
              id="passkey-name"
              placeholder="MacBook Touch ID"
              value={passkeyName}
              onChange={(e) => setPasskeyName(e.target.value)}
            />
          </div>
          <Button type="button" variant="outline" onClick={onAddPasskey}>
            Register passkey
          </Button>
        </div>
        {passkeys.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">
            No passkeys registered yet.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {passkeys.map((pk) => (
              <li
                key={pk.id}
                className="flex items-center justify-between py-2 text-sm"
              >
                <span>{pk.name ?? "Passkey"}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onDeletePasskey(pk.id)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Active Sessions */}
      <section className="border-border bg-card rounded-lg border p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Active sessions</h2>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onSignOutEverywhere}
          >
            Sign out everywhere
          </Button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">
            No active sessions found.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {s.isCurrent ? "Current session" : "Session"}{" "}
                    <span className="text-muted-foreground text-xs">
                      ({s.ipAddress ?? "unknown IP"})
                    </span>
                  </p>
                  <p className="text-muted-foreground max-w-md truncate text-xs">
                    {s.userAgent ?? "Unknown device"}
                  </p>
                </div>
                {!s.isCurrent ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onRevokeSession(s.token)}
                  >
                    Revoke
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
