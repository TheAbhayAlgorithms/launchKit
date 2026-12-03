"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createOrganizationAction } from "../actions";
import { createOrganizationSchema } from "../schemas";

type CreateOrgValues = z.infer<typeof createOrganizationSchema>;

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function CreateOrgForm() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const form = useForm<CreateOrgValues>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: { name: "", slug: "" },
  });

  async function onSubmit(values: CreateOrgValues) {
    setErrorMessage(null);
    const result = await createOrganizationAction(values);
    if (!result.ok || !result.data) {
      setErrorMessage(result.error ?? "Failed to create organization.");
      return;
    }
    router.push(`/app/${result.data.slug}`);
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
        <Label htmlFor="org-name">Organization name</Label>
        <Input
          id="org-name"
          placeholder="Acme Corp"
          {...form.register("name", {
            onChange: (e) => {
              if (!form.formState.dirtyFields.slug) {
                form.setValue("slug", toSlug(e.target.value));
              }
            },
          })}
        />
        {form.formState.errors.name ? (
          <p className="text-destructive text-xs">
            {form.formState.errors.name.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="org-slug">Workspace URL slug</Label>
        <Input id="org-slug" placeholder="acme" {...form.register("slug")} />
        {form.formState.errors.slug ? (
          <p className="text-destructive text-xs">
            {form.formState.errors.slug.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting
          ? "Creating workspace..."
          : "Create organization"}
      </Button>
    </form>
  );
}
