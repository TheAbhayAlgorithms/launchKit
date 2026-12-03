import * as React from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

interface AuthShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

/**
 * Shared responsive card layout for authentication routes.
 */
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <main className="bg-background flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="text-foreground text-base font-semibold tracking-tight"
        >
          LaunchKit
        </Link>
        <ThemeToggle />
      </div>
      <section className="border-border bg-card text-card-foreground w-full max-w-md rounded-lg border p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  );
}
