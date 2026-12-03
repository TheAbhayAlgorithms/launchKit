"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PaletteItem {
  label: string;
  href: string;
  group: string;
}

export function CommandPalette({ orgSlug }: { orgSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const items: PaletteItem[] = React.useMemo(
    () => [
      { label: "Overview", href: `/app/${orgSlug}`, group: "Workspace" },
      {
        label: "Projects",
        href: `/app/${orgSlug}/projects`,
        group: "Workspace",
      },
      { label: "Team", href: `/app/${orgSlug}/team`, group: "Workspace" },
      { label: "Billing", href: `/app/${orgSlug}/billing`, group: "Workspace" },
      {
        label: "Settings",
        href: `/app/${orgSlug}/settings`,
        group: "Workspace",
      },
      { label: "Profile", href: "/app/account/profile", group: "Account" },
      { label: "Security", href: "/app/account/security", group: "Account" },
      {
        label: "Notifications",
        href: "/app/account/notifications",
        group: "Account",
      },
    ],
    [orgSlug]
  );

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = items.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="Open command palette"
        onClick={() => setOpen(true)}
        className="text-muted-foreground gap-2"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="bg-muted hidden rounded px-1.5 py-0.5 text-[10px] font-medium sm:inline">
          ⌘K
        </kbd>
      </Button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20"
          onClick={() => setOpen(false)}
        >
          <div
            className="border-border bg-card w-full max-w-md rounded-lg border p-3 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <Input
              autoFocus
              aria-label="Filter navigation commands"
              placeholder="Jump to page..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <ul className="divide-border mt-2 max-h-64 divide-y overflow-y-auto">
              {filtered.length === 0 ? (
                <li className="text-muted-foreground px-3 py-4 text-center text-sm">
                  No matching pages.
                </li>
              ) : (
                filtered.map((item) => (
                  <li key={item.href}>
                    <button
                      type="button"
                      className="hover:bg-accent flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm"
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                        router.push(item.href);
                      }}
                    >
                      <span>{item.label}</span>
                      <span className="text-muted-foreground text-xs">
                        {item.group}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
