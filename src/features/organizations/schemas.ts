import { z } from "zod";

export const orgSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Slug must be at least 2 characters")
  .max(48, "Slug must be at most 48 characters")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug may only contain lowercase letters, numbers, and hyphens"
  );

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(80, "Organization name must be at most 80 characters"),
  slug: orgSlugSchema,
});

export const updateOrganizationSchema = z.object({
  organizationId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(80),
  slug: orgSlugSchema,
});

export const inviteMemberSchema = z.object({
  organizationId: z.string().uuid(),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  role: z.enum(["admin", "member"]),
});

export const invitationActionSchema = z.object({
  organizationId: z.string().uuid(),
  invitationId: z.string().uuid(),
});

export const changeMemberRoleSchema = z.object({
  organizationId: z.string().uuid(),
  memberId: z.string().uuid(),
  role: z.enum(["owner", "admin", "member"]),
});

export const removeMemberSchema = z.object({
  organizationId: z.string().uuid(),
  memberId: z.string().uuid(),
});

export const transferOwnershipSchema = z.object({
  organizationId: z.string().uuid(),
  targetMemberId: z.string().uuid(),
});

export const deleteOrganizationSchema = z.object({
  organizationId: z.string().uuid(),
  confirmSlug: z
    .string()
    .trim()
    .min(1, "Type the organization slug to confirm"),
});
