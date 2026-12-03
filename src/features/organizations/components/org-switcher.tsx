"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { switchOrganizationAction } from "../actions";

interface OrgOption {
  id: string;
  name: string;
  slug: string;
  role: string;
}

export function OrgSwitcher({
  organizations,
  currentOrgId,
}: {
  organizations: OrgOption[];
  currentOrgId: string;
}) {
  const router = useRouter();
  const [switching, setSwitching] = React.useState(false);

  async function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextOrgId = e.target.value;
    if (nextOrgId === "__new__") {
      router.push("/onboarding");
      return;
    }

    setSwitching(true);
    const result = await switchOrganizationAction(nextOrgId);
    setSwitching(false);
    if (result.ok && result.data) {
      router.push(`/app/${result.data.slug}`);
      router.refresh();
    }
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">Switch organization</span>
      <select
        aria-label="Switch organization"
        value={currentOrgId}
        disabled={switching}
        onChange={onChange}
        className="border-input bg-background text-foreground focus-visible:ring-ring h-9 rounded-md border px-2.5 text-sm focus-visible:ring-2 focus-visible:outline-none"
      >
        {organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name} ({org.role})
          </option>
        ))}
        <option value="__new__">+ New organization</option>
      </select>
    </label>
  );
}
