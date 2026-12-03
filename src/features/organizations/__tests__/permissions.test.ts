import { describe, expect, it } from "vitest";
import {
  hasPermission,
  ORG_ROLES,
  PERMISSIONS,
  type OrgRole,
  type Permission,
} from "../permissions";

const EXPECTED_MATRIX: Record<OrgRole, Record<Permission, boolean>> = {
  owner: {
    "org:read": true,
    "org:update": true,
    "org:delete": true,
    "org:transfer_ownership": true,
    "member:read": true,
    "member:invite": true,
    "member:update_role": true,
    "member:remove": true,
    "billing:read": true,
    "billing:manage": true,
    "projects:read": true,
    "projects:write": true,
    "api_keys:read": true,
    "api_keys:manage": true,
    "audit:read": true,
  },
  admin: {
    "org:read": true,
    "org:update": true,
    "org:delete": false,
    "org:transfer_ownership": false,
    "member:read": true,
    "member:invite": true,
    "member:update_role": true,
    "member:remove": true,
    "billing:read": true,
    "billing:manage": true,
    "projects:read": true,
    "projects:write": true,
    "api_keys:read": true,
    "api_keys:manage": true,
    "audit:read": true,
  },
  member: {
    "org:read": true,
    "org:update": false,
    "org:delete": false,
    "org:transfer_ownership": false,
    "member:read": true,
    "member:invite": false,
    "member:update_role": false,
    "member:remove": false,
    "billing:read": true,
    "billing:manage": false,
    "projects:read": true,
    "projects:write": true,
    "api_keys:read": false,
    "api_keys:manage": false,
    "audit:read": false,
  },
};

describe("RBAC permission matrix", () => {
  const cases: Array<{
    role: OrgRole;
    permission: Permission;
    expected: boolean;
  }> = [];

  for (const role of ORG_ROLES) {
    for (const permission of PERMISSIONS) {
      cases.push({
        role,
        permission,
        expected: EXPECTED_MATRIX[role][permission],
      });
    }
  }

  it.each(cases)(
    "role '$role' -> '$permission' is $expected",
    ({ role, permission, expected }) => {
      expect(hasPermission(role, permission)).toBe(expected);
    }
  );

  it("denies unknown, null, or empty roles", () => {
    for (const permission of PERMISSIONS) {
      expect(hasPermission(null, permission)).toBe(false);
      expect(hasPermission(undefined, permission)).toBe(false);
      expect(hasPermission("", permission)).toBe(false);
      expect(hasPermission("superadmin", permission)).toBe(false);
    }
  });
});
