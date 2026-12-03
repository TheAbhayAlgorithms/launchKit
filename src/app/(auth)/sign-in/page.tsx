import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function SignInPlaceholderPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="border-border bg-card text-card-foreground w-full max-w-sm rounded-lg border p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Sign in</h1>
          <ThemeToggle />
        </div>
        <p className="text-muted-foreground mt-2 text-sm">
          Authentication will be implemented in Module 3.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
