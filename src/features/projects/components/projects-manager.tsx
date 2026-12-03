"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "../actions";

interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
}

interface ProjectsManagerProps {
  organizationId: string;
  items: ProjectItem[];
  total: number;
  page: number;
  totalPages: number;
  search: string;
  sort: "newest" | "oldest" | "name";
}

export function ProjectsManager({
  organizationId,
  items,
  total,
  page,
  totalPages,
  search: initialSearch,
  sort: initialSort,
}: ProjectsManagerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [search, setSearch] = React.useState(initialSearch);
  const [sort, setSort] = React.useState(initialSort);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  function pushQuery(next: { search?: string; sort?: string; page?: number }) {
    const params = new URLSearchParams();
    const s = next.search ?? search;
    const so = next.sort ?? sort;
    const p = next.page ?? 1;
    if (s) params.set("search", s);
    if (so !== "newest") params.set("sort", so);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await createProjectAction({
      organizationId,
      name,
      description,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Failed to create project.");
      return;
    }
    setName("");
    setDescription("");
    router.refresh();
  }

  async function onToggleArchive(item: ProjectItem) {
    setError(null);
    const nextStatus = item.status === "active" ? "archived" : "active";
    const res = await updateProjectAction({
      organizationId,
      projectId: item.id,
      name: item.name,
      description: item.description ?? "",
      status: nextStatus,
    });
    if (!res.ok) {
      setError(res.error ?? "Failed to update project.");
      return;
    }
    router.refresh();
  }

  async function onDelete(projectId: string) {
    setError(null);
    const res = await deleteProjectAction({ organizationId, projectId });
    if (!res.ok) {
      setError(res.error ?? "Failed to delete project.");
      return;
    }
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

      <section className="border-border bg-card rounded-lg border p-5">
        <h2 className="text-base font-semibold">New project</h2>
        <form
          onSubmit={onCreate}
          className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end"
        >
          <div className="space-y-1">
            <Label htmlFor="project-name">Name</Label>
            <Input
              id="project-name"
              required
              placeholder="Q1 Launch"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="project-desc">Description</Label>
            <Input
              id="project-desc"
              placeholder="Optional summary"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? "Creating..." : "Create project"}
          </Button>
        </form>
      </section>

      <section className="border-border bg-card rounded-lg border p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushQuery({ search, page: 1 });
            }}
            className="flex flex-1 gap-2"
          >
            <Input
              aria-label="Search projects"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
          </form>

          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => {
              const nextSort = e.target.value as "newest" | "oldest" | "name";
              setSort(nextSort);
              pushQuery({ sort: nextSort, page: 1 });
            }}
            className="border-input bg-background h-9 rounded-md border px-2.5 text-sm"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name (A-Z)</option>
          </select>
        </div>

        {items.length === 0 ? (
          <div className="text-muted-foreground py-10 text-center text-sm">
            No projects found. Create your first project above.
          </div>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">
                    {item.name}{" "}
                    <span className="bg-secondary text-secondary-foreground ml-1 rounded px-2 py-0.5 text-xs">
                      {item.status}
                    </span>
                  </p>
                  {item.description ? (
                    <p className="text-muted-foreground text-xs">
                      {item.description}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onToggleArchive(item)}
                  >
                    {item.status === "active" ? "Archive" : "Restore"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(item.id)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="border-border text-muted-foreground mt-4 flex items-center justify-between border-t pt-4 text-xs">
          <span>
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => pushQuery({ page: page - 1 })}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => pushQuery({ page: page + 1 })}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
