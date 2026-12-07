import { searchAdminUsers } from "@/features/admin/queries";
import { AdminUsersClient } from "@/features/admin/components/admin-users-client";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const users = await searchAdminUsers(q);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Search users, revoke sessions, ban/unban, and impersonate.
        </p>
      </div>

      <AdminUsersClient users={users} initialQuery={q} />
    </div>
  );
}
