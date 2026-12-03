"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  invitations,
  members,
  organizations,
  sessions,
  subscriptions,
} from "@/db/schema";
import { writeAudit } from "@/lib/audit";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { sendEmail } from "@/lib/email";
import { getEnv } from "@/lib/env";
import { requireOrgMembership, requirePermission } from "@/lib/org-guards";
import {
  cancelOrganizationSubscriptionBeforeDelete,
  syncOrganizationSeats,
} from "@/features/billing/seat-sync";
import {
  changeMemberRoleSchema,
  createOrganizationSchema,
  deleteOrganizationSchema,
  invitationActionSchema,
  inviteMemberSchema,
  removeMemberSchema,
  transferOwnershipSchema,
  updateOrganizationSchema,
} from "./schemas";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export async function createOrganizationAction(
  input: unknown
): Promise<ActionResult<{ slug: string }>> {
  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const { user, session } = await requireVerifiedUser();
  const db = getDb();

  const [existing] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.slug, parsed.data.slug))
    .limit(1);

  if (existing) {
    return { ok: false, error: "That organization slug is already taken." };
  }

  const created = await db.transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({
        name: parsed.data.name,
        slug: parsed.data.slug,
      })
      .returning();

    if (!org) {
      throw new Error("Failed to create organization");
    }

    await tx.insert(members).values({
      organizationId: org.id,
      userId: user.id,
      role: "owner",
    });

    await tx.insert(subscriptions).values({
      organizationId: org.id,
      planKey: "free",
      interval: "month",
      status: "active",
      seats: 3,
      unitAmountMinor: 0,
      currency: "usd",
    });

    await tx
      .update(sessions)
      .set({ activeOrganizationId: org.id })
      .where(eq(sessions.id, session.id));

    return org;
  });

  await writeAudit({
    organizationId: created.id,
    actorId: user.id,
    action: "organization.created",
    targetType: "organization",
    targetId: created.id,
    metadata: { slug: created.slug },
  });

  revalidatePath("/app");
  return { ok: true, data: { slug: created.slug } };
}

export async function switchOrganizationAction(
  organizationId: string
): Promise<ActionResult<{ slug: string }>> {
  const ctx = await requireOrgMembership(organizationId, "id");
  const db = getDb();

  await db
    .update(sessions)
    .set({ activeOrganizationId: ctx.organization.id })
    .where(eq(sessions.id, ctx.session.id));

  return { ok: true, data: { slug: ctx.organization.slug } };
}

export async function updateOrganizationAction(
  input: unknown
): Promise<ActionResult<{ slug: string }>> {
  const parsed = updateOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const ctx = await requirePermission(parsed.data.organizationId, "org:update");
  const db = getDb();

  if (parsed.data.slug !== ctx.organization.slug) {
    const [slugConflict] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, parsed.data.slug))
      .limit(1);
    if (slugConflict) {
      return { ok: false, error: "That organization slug is already taken." };
    }
  }

  await db
    .update(organizations)
    .set({
      name: parsed.data.name,
      slug: parsed.data.slug,
    })
    .where(eq(organizations.id, ctx.organization.id));

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "organization.updated",
    targetType: "organization",
    targetId: ctx.organization.id,
    metadata: { name: parsed.data.name, slug: parsed.data.slug },
  });

  revalidatePath(`/app/${parsed.data.slug}`);
  return { ok: true, data: { slug: parsed.data.slug } };
}

export async function inviteMemberAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "member:invite"
  );
  const db = getDb();
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL;

  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  const [inv] = await db
    .insert(invitations)
    .values({
      organizationId: ctx.organization.id,
      email: parsed.data.email,
      role: parsed.data.role,
      status: "pending",
      inviterId: ctx.user.id,
      expiresAt,
    })
    .returning();

  if (!inv) {
    return { ok: false, error: "Failed to create invitation." };
  }

  await sendEmail({
    to: inv.email,
    subject: `You're invited to join ${ctx.organization.name} on LaunchKit`,
    text: `${ctx.user.name} invited you to join ${ctx.organization.name} as ${inv.role}. Open ${baseUrl}/invite/${inv.id} to respond.`,
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invited",
    targetType: "invitation",
    targetId: inv.id,
    metadata: { email: inv.email, role: inv.role },
  });

  revalidatePath(`/app/${ctx.organization.slug}/team`);
  return { ok: true };
}

export async function resendInvitationAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = invitationActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid invitation" };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "member:invite"
  );
  const db = getDb();
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL;

  const newExpiry = new Date(Date.now() + INVITE_TTL_MS);
  const [inv] = await db
    .update(invitations)
    .set({ expiresAt: newExpiry })
    .where(
      and(
        eq(invitations.id, parsed.data.invitationId),
        eq(invitations.organizationId, ctx.organization.id),
        eq(invitations.status, "pending")
      )
    )
    .returning();

  if (!inv) {
    return { ok: false, error: "Pending invitation not found." };
  }

  await sendEmail({
    to: inv.email,
    subject: `Reminder: join ${ctx.organization.name} on LaunchKit`,
    text: `Open ${baseUrl}/invite/${inv.id} to accept your invitation as ${inv.role}.`,
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invitation_resent",
    targetType: "invitation",
    targetId: inv.id,
  });

  revalidatePath(`/app/${ctx.organization.slug}/team`);
  return { ok: true };
}

export async function revokeInvitationAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = invitationActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid invitation" };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "member:invite"
  );
  const db = getDb();

  const [inv] = await db
    .update(invitations)
    .set({ status: "revoked" })
    .where(
      and(
        eq(invitations.id, parsed.data.invitationId),
        eq(invitations.organizationId, ctx.organization.id),
        eq(invitations.status, "pending")
      )
    )
    .returning();

  if (!inv) {
    return { ok: false, error: "Pending invitation not found." };
  }

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invitation_revoked",
    targetType: "invitation",
    targetId: inv.id,
    metadata: { email: inv.email },
  });

  revalidatePath(`/app/${ctx.organization.slug}/team`);
  return { ok: true };
}

export async function respondToInvitationAction(
  invitationId: string,
  decision: "accept" | "decline"
): Promise<ActionResult<{ orgSlug?: string }>> {
  const { user, session } = await requireVerifiedUser();
  const db = getDb();

  const [inv] = await db
    .select({
      id: invitations.id,
      organizationId: invitations.organizationId,
      email: invitations.email,
      role: invitations.role,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
      orgSlug: organizations.slug,
    })
    .from(invitations)
    .innerJoin(organizations, eq(invitations.organizationId, organizations.id))
    .where(eq(invitations.id, invitationId))
    .limit(1);

  if (!inv) {
    return { ok: false, error: "Invitation not found." };
  }

  if (inv.status !== "pending") {
    return { ok: false, error: `This invitation is already ${inv.status}.` };
  }

  if (inv.expiresAt <= new Date()) {
    return { ok: false, error: "This invitation has expired." };
  }

  // Edge case: Invites only work for the invited verified email.
  if (user.email.toLowerCase() !== inv.email.toLowerCase()) {
    return {
      ok: false,
      error: "This invitation was sent to a different email address.",
    };
  }

  if (decision === "decline") {
    await db
      .update(invitations)
      .set({ status: "declined" })
      .where(eq(invitations.id, inv.id));

    await writeAudit({
      organizationId: inv.organizationId,
      actorId: user.id,
      action: "member.invitation_declined",
      targetType: "invitation",
      targetId: inv.id,
    });

    return { ok: true };
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(members)
      .values({
        organizationId: inv.organizationId,
        userId: user.id,
        role: inv.role,
      })
      .onConflictDoNothing({
        target: [members.organizationId, members.userId],
      });

    await tx
      .update(invitations)
      .set({ status: "accepted" })
      .where(eq(invitations.id, inv.id));

    await tx
      .update(sessions)
      .set({ activeOrganizationId: inv.organizationId })
      .where(eq(sessions.id, session.id));
  });

  await writeAudit({
    organizationId: inv.organizationId,
    actorId: user.id,
    action: "member.joined",
    targetType: "user",
    targetId: user.id,
    metadata: { role: inv.role, invitationId: inv.id },
  });

  await syncOrganizationSeats(inv.organizationId);

  return { ok: true, data: { orgSlug: inv.orgSlug } };
}

export async function changeMemberRoleAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = changeMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid role update request." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "member:update_role"
  );
  const db = getDb();

  const [target] = await db
    .select()
    .from(members)
    .where(
      and(
        eq(members.id, parsed.data.memberId),
        eq(members.organizationId, ctx.organization.id)
      )
    )
    .limit(1);

  if (!target) {
    return { ok: false, error: "Member not found." };
  }

  // Edge case: Admins cannot modify owners or promote to owner.
  if (
    ctx.membership.role === "admin" &&
    (target.role === "owner" || parsed.data.role === "owner")
  ) {
    return {
      ok: false,
      error: "Admins cannot modify owners or assign the owner role.",
    };
  }

  // Edge case: The last owner cannot be demoted.
  if (target.role === "owner" && parsed.data.role !== "owner") {
    const owners = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.organizationId, ctx.organization.id),
          eq(members.role, "owner")
        )
      );

    if (owners.length <= 1) {
      return {
        ok: false,
        error: "Cannot demote the last owner. Transfer ownership first.",
      };
    }
  }

  await db
    .update(members)
    .set({ role: parsed.data.role })
    .where(eq(members.id, target.id));

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.role_changed",
    targetType: "member",
    targetId: target.id,
    metadata: { from: target.role, to: parsed.data.role },
  });

  revalidatePath(`/app/${ctx.organization.slug}/team`);
  return { ok: true };
}

export async function removeMemberAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = removeMemberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid member removal request." };
  }

  const ctx = await requireOrgMembership(parsed.data.organizationId, "id");
  const db = getDb();

  const [target] = await db
    .select()
    .from(members)
    .where(
      and(
        eq(members.id, parsed.data.memberId),
        eq(members.organizationId, ctx.organization.id)
      )
    )
    .limit(1);

  if (!target) {
    return { ok: false, error: "Member not found." };
  }

  const isSelfLeave = target.userId === ctx.user.id;
  if (!isSelfLeave) {
    await requirePermission(ctx.organization.id, "member:remove");
    // Edge case: Admins cannot remove owners.
    if (ctx.membership.role === "admin" && target.role === "owner") {
      return { ok: false, error: "Admins cannot remove organization owners." };
    }
  }

  // Edge case: The last owner cannot leave or be removed.
  if (target.role === "owner") {
    const owners = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.organizationId, ctx.organization.id),
          eq(members.role, "owner")
        )
      );

    if (owners.length <= 1) {
      return {
        ok: false,
        error:
          "The last owner cannot leave or be removed. Transfer ownership first.",
      };
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(members).where(eq(members.id, target.id));
    await tx
      .update(sessions)
      .set({ activeOrganizationId: null })
      .where(
        and(
          eq(sessions.userId, target.userId),
          eq(sessions.activeOrganizationId, ctx.organization.id)
        )
      );
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: isSelfLeave ? "member.left" : "member.removed",
    targetType: "user",
    targetId: target.userId,
  });

  await syncOrganizationSeats(ctx.organization.id);

  if (isSelfLeave) {
    redirect("/app");
  }

  revalidatePath(`/app/${ctx.organization.slug}/team`);
  return { ok: true };
}

export async function transferOwnershipAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = transferOwnershipSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid ownership transfer request." };
  }

  const ctx = await requirePermission(
    parsed.data.organizationId,
    "org:transfer_ownership"
  );
  const db = getDb();

  const [target] = await db
    .select()
    .from(members)
    .where(
      and(
        eq(members.id, parsed.data.targetMemberId),
        eq(members.organizationId, ctx.organization.id)
      )
    )
    .limit(1);

  if (!target || target.id === ctx.membership.id) {
    return { ok: false, error: "Select another member to transfer ownership." };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(members)
      .set({ role: "owner" })
      .where(eq(members.id, target.id));

    await tx
      .update(members)
      .set({ role: "admin" })
      .where(eq(members.id, ctx.membership.id));
  });

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "organization.ownership_transferred",
    targetType: "user",
    targetId: target.userId,
  });

  revalidatePath(`/app/${ctx.organization.slug}`);
  return { ok: true };
}

export async function deleteOrganizationAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = deleteOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const ctx = await requirePermission(parsed.data.organizationId, "org:delete");

  if (parsed.data.confirmSlug !== ctx.organization.slug) {
    return {
      ok: false,
      error: `Confirmation slug must match "${ctx.organization.slug}".`,
    };
  }

  const db = getDb();

  await cancelOrganizationSubscriptionBeforeDelete(ctx.organization.id);

  await writeAudit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "organization.deleted",
    targetType: "organization",
    targetId: ctx.organization.id,
    metadata: { slug: ctx.organization.slug },
  });

  await db
    .delete(organizations)
    .where(eq(organizations.id, ctx.organization.id));

  redirect("/app");
}
