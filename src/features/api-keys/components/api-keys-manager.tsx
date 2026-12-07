"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createApiKeyAction,
  createOutgoingWebhookAction,
  deleteOutgoingWebhookAction,
  revokeApiKeyAction,
  rotateApiKeyAction,
} from "../actions";
import type { ApiKeyScope } from "../schemas";

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
}

interface OutgoingWebhookRow {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
}

export function ApiKeysManager({
  organizationId,
  canManage,
  keys,
  webhooks,
}: {
  organizationId: string;
  canManage: boolean;
  keys: ApiKeyRow[];
  webhooks: OutgoingWebhookRow[];
}) {
  const router = useRouter();
  const [keyName, setKeyName] = React.useState("");
  const [scopes, setScopes] = React.useState<ApiKeyScope[]>([
    "projects:read",
    "projects:write",
  ]);
  const [expiresInDays, setExpiresInDays] = React.useState("90");
  const [revealedSecret, setRevealedSecret] = React.useState<string | null>(
    null
  );

  const [webhookUrl, setWebhookUrl] = React.useState("");
  const [revealedWebhookSecret, setRevealedWebhookSecret] = React.useState<
    string | null
  >(null);

  const [error, setError] = React.useState<string | null>(null);

  function toggleScope(scope: ApiKeyScope) {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function onCreateKey(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRevealedSecret(null);

    const res = await createApiKeyAction({
      organizationId,
      name: keyName,
      scopes,
      expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
    });

    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to create API key.");
      return;
    }

    setKeyName("");
    setRevealedSecret(res.data.rawKey);
    router.refresh();
  }

  async function onRotateKey(apiKeyId: string) {
    setError(null);
    setRevealedSecret(null);
    const res = await rotateApiKeyAction({ organizationId, apiKeyId });
    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to rotate API key.");
      return;
    }
    setRevealedSecret(res.data.rawKey);
    router.refresh();
  }

  async function onRevokeKey(apiKeyId: string) {
    setError(null);
    const res = await revokeApiKeyAction({ organizationId, apiKeyId });
    if (!res.ok) {
      setError(res.error ?? "Failed to revoke API key.");
      return;
    }
    router.refresh();
  }

  async function onCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRevealedWebhookSecret(null);

    const res = await createOutgoingWebhookAction({
      organizationId,
      url: webhookUrl,
      events: ["*"],
    });

    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to create webhook.");
      return;
    }

    setWebhookUrl("");
    setRevealedWebhookSecret(res.data.signingSecret);
    router.refresh();
  }

  async function onDeleteWebhook(webhookId: string) {
    setError(null);
    const res = await deleteOutgoingWebhookAction({
      organizationId,
      webhookId,
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to delete webhook.");
      return;
    }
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

      {revealedSecret ? (
        <div
          role="status"
          className="border-border bg-muted rounded-md border p-4 text-sm"
        >
          <p className="font-semibold">
            Copy your API key now — it will not be shown again:
          </p>
          <code className="bg-background mt-2 block rounded p-2 font-mono text-xs break-all">
            {revealedSecret}
          </code>
        </div>
      ) : null}

      {revealedWebhookSecret ? (
        <div
          role="status"
          className="border-border bg-muted rounded-md border p-4 text-sm"
        >
          <p className="font-semibold">
            Copy your outgoing webhook signing secret now:
          </p>
          <code className="bg-background mt-2 block rounded p-2 font-mono text-xs break-all">
            {revealedWebhookSecret}
          </code>
        </div>
      ) : null}

      {canManage ? (
        <section className="border-border bg-card rounded-lg border p-6">
          <h2 className="text-lg font-semibold">Create API key</h2>
          <form onSubmit={onCreateKey} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="key-name">Key name</Label>
                <Input
                  id="key-name"
                  required
                  placeholder="Production Sync"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="key-expiry">Expires in (days)</Label>
                <Input
                  id="key-expiry"
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              {(["projects:read", "projects:write"] as const).map((scope) => (
                <label key={scope} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={scopes.includes(scope)}
                    onChange={() => toggleScope(scope)}
                  />
                  <span className="font-mono text-xs">{scope}</span>
                </label>
              ))}
            </div>

            <Button type="submit">Create API key</Button>
          </form>
        </section>
      ) : null}

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">API keys ({keys.length})</h2>
        {keys.length === 0 ? (
          <p className="text-muted-foreground mt-3 text-sm">
            No API keys created yet.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {keys.map((k) => (
              <li
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {k.name}{" "}
                    <code className="bg-muted ml-1 rounded px-1.5 py-0.5 text-xs">
                      {k.prefix}…
                    </code>
                    {k.revokedAt ? (
                      <span className="text-destructive ml-2 text-xs">
                        Revoked
                      </span>
                    ) : null}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Scopes: {k.scopes.join(", ")} · Last used:{" "}
                    {k.lastUsedAt
                      ? new Date(k.lastUsedAt).toLocaleString()
                      : "Never"}
                  </p>
                </div>

                {canManage && !k.revokedAt ? (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onRotateKey(k.id)}
                    >
                      Rotate
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => onRevokeKey(k.id)}
                    >
                      Revoke
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-lg font-semibold">Outgoing webhooks</h2>
        {canManage ? (
          <form
            onSubmit={onCreateWebhook}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <Input
              aria-label="Webhook HTTPS URL"
              type="url"
              required
              placeholder="https://example.com/webhooks/launchkit"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <Button type="submit">Add endpoint</Button>
          </form>
        ) : null}

        {webhooks.length === 0 ? (
          <p className="text-muted-foreground mt-4 text-sm">
            No outgoing webhooks configured.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {webhooks.map((wh) => (
              <li
                key={wh.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-mono text-xs">{wh.url}</p>
                  <p className="text-muted-foreground text-xs">
                    Events: {wh.events.join(", ")}
                  </p>
                </div>
                {canManage ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => onDeleteWebhook(wh.id)}
                  >
                    Remove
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
