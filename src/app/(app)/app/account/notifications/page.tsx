import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export default async function NotificationSettingsPage() {
  const session = await requireVerifiedUser();
  const db = getDb();

  const items = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, session.user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(20);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="border-border mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Notifications
          </h1>
          <p className="text-muted-foreground text-sm">
            In-app notifications and delivery preferences.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/app">
            <Button type="button" variant="outline" size="sm">
              Back to app
            </Button>
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <section className="border-border bg-card rounded-lg border p-6">
        <h2 className="text-base font-semibold">Recent notifications</h2>
        {items.length === 0 ? (
          <p className="text-muted-foreground mt-3 text-sm">
            You have no notifications yet.
          </p>
        ) : (
          <ul className="divide-border mt-4 divide-y">
            {items.map((n) => (
              <li key={n.id} className="py-3 text-sm">
                <p className="font-medium">{n.title}</p>
                <p className="text-muted-foreground text-xs">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
