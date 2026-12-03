import Link from "next/link";

export default function AdminPlaceholderPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-xl font-semibold">Platform Admin</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Platform admin controls and 404 enforcement will be implemented in
        Module 12.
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
