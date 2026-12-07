"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db";
import { members, organizations, users } from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireVerifiedUser } from "@/lib/auth-guards";

const deleteAccountSchema = z.object({
  confirmEmail: z.string().trim().email("Enter your email address to confirm"),
});

/**
 * Deletes the authenticated user's account after verifying typed email confirmation
 * and ensuring they are not the sole owner of any organization.
 */
export async function deleteAccountAction(
  input: unknown
): Promise<{ ok: boolean; error?: string }> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid confirmation.",
    };
  }

  const { user } = await requireVerifiedUser();

  if (parsed.data.confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
    return {
      ok: false,
      error: "Confirmation email does not match your account email.",
    };
  }

  const db = getDb();
  const ownedMemberships = await db
    .select({
      organizationId: members.organizationId,
      orgName: organizations.name,
    })
    .from(members)
    .innerJoin(organizations, eq(members.organizationId, organizations.id))
    .where(and(eq(members.userId, user.id), eq(members.role, "owner")));

  for (const owned of ownedMemberships) {
    const owners = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.organizationId, owned.organizationId),
          eq(members.role, "owner")
        )
      );

    if (owners.length <= 1) {
      return {
        ok: false,
        error: `You are the sole owner of "${owned.orgName}". Transfer ownership or delete that organization before deleting your account.`,
      };
    }
  }

  await writeAudit({
    actorId: user.id,
    action: "account.deleted",
    targetType: "user",
    targetId: user.id,
  });

  await db.delete(users).where(eq(users.id, user.id));
  redirect("/sign-in?deleted=1");
}
