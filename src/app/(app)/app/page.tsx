import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AppPlaceholderPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <div className="border-border flex items-center justify-between border-b pb-4">
        <h1 className="text-xl font-semibold">Tenant Application</h1>
        <ThemeToggle />
      </div>
      <p className="text-muted-foreground mt-4 text-sm">
        Protected tenant workspace routes will be wired in Modules 3–9.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
      >
        Back to home
      </Link>
    </main>
  );
}
