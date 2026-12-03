export const ORG_ROLES = ["owner", "admin", "member"] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export const PERMISSIONS = [
  "org:read",
  "org:update",
  "org:delete",
  "org:transfer_ownership",
  "member:read",
  "member:invite",
  "member:update_role",
  "member:remove",
  "billing:read",
  "billing:manage",
  "projects:read",
  "projects:write",
  "api_keys:read",
  "api_keys:manage",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Single canonical RBAC permission matrix for organization roles.
 * Matches docs/SPEC.md. UI hiding is cosmetic; server checks are mandatory.
 */
export const PERMISSION_MATRIX: Record<OrgRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>(PERMISSIONS),
  admin: new Set<Permission>([
    "org:read",
    "org:update",
    "member:read",
    "member:invite",
    "member:update_role",
    "member:remove",
    "billing:read",
    "billing:manage",
    "projects:read",
    "projects:write",
    "api_keys:read",
    "api_keys:manage",
    "audit:read",
  ]),
  member: new Set<Permission>([
    "org:read",
    "member:read",
    "billing:read",
    "projects:read",
    "projects:write",
  ]),
};

/**
 * Returns true if the given role grants the requested permission.
 */
export function hasPermission(
  role: string | null | undefined,
  permission: Permission
): boolean {
  if (!role || !(role in PERMISSION_MATRIX)) {
    return false;
  }
  return PERMISSION_MATRIX[role as OrgRole].has(permission);
}
