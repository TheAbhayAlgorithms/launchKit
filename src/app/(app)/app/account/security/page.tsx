import Link from "next/link";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { passkeys, sessions } from "@/db/schema";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { SecuritySettings } from "@/features/auth/components/security-settings";

export default async function SecuritySettingsPage() {
  const session = await requireVerifiedUser();
  const db = getDb();
  await headers();

  const [userSessions, userPasskeys] = await Promise.all([
    db
      .select({
        id: sessions.id,
        token: sessions.token,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, session.user.id)),
    db
      .select({
        id: passkeys.id,
        name: passkeys.name,
        createdAt: passkeys.createdAt,
      })
      .from(passkeys)
      .where(eq(passkeys.userId, session.user.id)),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="border-border mb-8 flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Account Security
          </h1>
          <p className="text-muted-foreground text-sm">
            Manage your email, password, two-factor authentication, passkeys,
            and active sessions.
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

      <SecuritySettings
        userEmail={session.user.email}
        twoFactorEnabled={Boolean(session.user.twoFactorEnabled)}
        initialSessions={userSessions.map((s) => ({
          id: s.id,
          token: s.token,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          isCurrent: s.id === session.session.id,
        }))}
        initialPasskeys={userPasskeys.map((pk) => ({
          id: pk.id,
          name: pk.name,
          createdAt: pk.createdAt.toISOString(),
        }))}
      />
    </main>
  );
}
