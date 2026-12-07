"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { grantEntitlementOverrideAction } from "../actions";

interface AdminOrgRow {
  id: string;
  name: string;
  slug: string;
  planKey: string | null;
  status: string | null;
  seats: number | null;
}

export function AdminOrgsClient({
  organizations,
  initialQuery,
}: {
  organizations: AdminOrgRow[];
  initialQuery: string;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);
  const [selectedOrgId, setSelectedOrgId] = React.useState(
    organizations[0]?.id ?? ""
  );
  const [key, setKey] = React.useState("projects");
  const [value, setValue] = React.useState("50");
  const [reason, setReason] = React.useState("Customer pilot extension");
  const [expiresInDays, setExpiresInDays] = React.useState("30");
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(
      query.trim()
        ? `/admin/organizations?q=${encodeURIComponent(query.trim())}`
        : "/admin/organizations"
    );
  }

  async function onGrantOverride(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const res = await grantEntitlementOverrideAction({
      organizationId: selectedOrgId,
      featureOrLimitKey: key,
      value,
      reason,
      expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
    });

    if (!res.ok) {
      setError(res.error ?? "Failed to grant override.");
      return;
    }

    setStatus("Entitlement override granted and audited.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {error}
        </div>
      ) : null}

      {status ? (
        <div
          role="status"
          className="border-border bg-muted rounded-md border px-4 py-3 text-sm"
        >
          {status}
        </div>
      ) : null}

      <form onSubmit={onSearch} className="flex max-w-md gap-2">
        <Input
          aria-label="Search organizations"
          placeholder="Search by name or slug..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <ul className="divide-border border-border bg-card divide-y rounded-lg border">
        {organizations.map((org) => (
          <li
            key={org.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
          >
            <div>
              <p className="font-medium">
                {org.name}{" "}
                <span className="text-muted-foreground text-xs">
                  /{org.slug}
                </span>
              </p>
              <p className="text-muted-foreground text-xs">
                Plan: {org.planKey ?? "free"} · Status: {org.status ?? "active"}{" "}
                · Seats: {org.seats ?? 1}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedOrgId(org.id)}
            >
              Select for override
            </Button>
          </li>
        ))}
      </ul>

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-base font-semibold">Grant entitlement override</h2>
        <form
          onSubmit={onGrantOverride}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            aria-label="Target organization"
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="border-input bg-background h-10 rounded-md border px-3 text-sm"
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Feature or limit key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="border-input bg-background h-10 rounded-md border px-3 text-sm"
          >
            <option value="projects">projects</option>
            <option value="apiRequestsPerMonth">apiRequestsPerMonth</option>
            <option value="maxSeats">maxSeats</option>
            <option value="apiKeys">apiKeys</option>
            <option value="outgoingWebhooks">outgoingWebhooks</option>
            <option value="auditLogExport">auditLogExport</option>
            <option value="prioritySupport">prioritySupport</option>
          </select>

          <Input
            aria-label="Override value"
            placeholder="Value (e.g. 50, true, unlimited)"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <Input
            aria-label="Expires in days"
            type="number"
            placeholder="Days"
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(e.target.value)}
          />
          <Input
            aria-label="Override reason"
            placeholder="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Button type="submit" className="sm:col-span-2 lg:col-span-5">
            Grant override
          </Button>
        </form>
      </section>
    </div>
  );
}
