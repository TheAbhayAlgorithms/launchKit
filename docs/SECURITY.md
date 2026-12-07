# Security Audit & Hardening (`docs/SECURITY.md`)

> **Reviewed**: 2026-12-08  
> **Framework**: Next.js `16.5.1` (latest patched `16.5.x`)  
> **Dependency Audit (`pnpm audit --prod`)**: 0 known vulnerabilities

---

## 1. Findings & Remediations

| ID         | Severity   | Finding                                                                                                                                                                        | Fix Applied                                                                                                                                                               | Verification Test                                      |
| ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **SEC-01** | **High**   | `next.config.ts` lacked CSP and standard security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`). | Added `headers()` in `next.config.ts` emitting strict CSP + security headers on `/(.*)`.                                                                                  | `src/features/auth/__tests__/account-security.test.ts` |
| **SEC-02** | **High**   | Self-service user data export and account deletion were missing.                                                                                                               | Added `GET /api/account/export` (JSON export excluding secrets/hashes) and `deleteAccountAction` (typed email confirmation + sole-owner guard) on `/app/account/profile`. | `src/features/auth/__tests__/account-security.test.ts` |
| **SEC-03** | **Medium** | `next` was on `16.5.0`; `16.5.1` patch was available.                                                                                                                          | Upgraded `next` to `16.5.1` in `package.json` and `pnpm-lock.yaml`.                                                                                                       | `pnpm build` & `pnpm audit --prod`                     |
| **SEC-04** | **Low**    | `submitContactAction` had no IP rate limit.                                                                                                                                    | Added `checkRateLimit("contact:" + ip, { maxRequests: 5, windowMs: 600_000 })` in `src/features/marketing/contact-action.ts`.                                             | `pnpm typecheck` & `pnpm build`                        |

---

## 2. Authorization Matrix Across Every Route & Server Action

### App Router Pages & Route Handlers

| Route                                                                                               | Guard / Auth Mechanism                           | Notes                                                                                     |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `/`, `/features`, `/pricing`, `/faq`, `/contact`, `/changelog`, `/blog`, `/blog/[slug]`, `/legal/*` | Public                                           | Static / public marketing pages; contact action rate-limited                              |
| `/sign-in`, `/sign-up`, `/verify`, `/forgot-password`, `/reset-password`, `/two-factor`             | Public / Partial session                         | Redirects verified users; allow-listed `getSafeRedirectUrl()`                             |
| `/invite/[id]`                                                                                      | Public view -> `requireVerifiedUser()` on action | Strictly requires signed-in verified email === invitation email                           |
| `/app`, `/onboarding`                                                                               | `requireVerifiedUser()`                          | Server-verified session + `emailVerified`                                                 |
| `/app/account/profile`, `/app/account/security`, `/app/account/notifications`                       | `requireVerifiedUser()`                          | User-scoped (`eq(table.userId, session.user.id)`)                                         |
| `/app/[orgSlug]`, `/app/[orgSlug]/projects`                                                         | `requireOrgMembership(slug)` + `projects:read`   | Server-verified membership from PostgreSQL                                                |
| `/app/[orgSlug]/team`                                                                               | `requireOrgMembership(slug)` + `member:read`     | Invite/role/remove actions enforce `member:invite`, `member:update_role`, `member:remove` |
| `/app/[orgSlug]/billing`, `/app/[orgSlug]/billing/success`                                          | `requireOrgMembership(slug)` + `billing:read`    | Mutations enforce `billing:manage`                                                        |
| `/app/[orgSlug]/api-keys`                                                                           | `requireOrgMembership(slug)` + `api_keys:read`   | Mutations enforce `api_keys:manage` + `apiKeys` entitlement                               |
| `/app/[orgSlug]/audit-log`, `/app/[orgSlug]/audit-log/export`                                       | `requireOrgMembership(slug)` + `audit:read`      | Export also enforces `auditLogExport` entitlement; CSV formula-escaped                    |
| `/app/[orgSlug]/settings`                                                                           | `requireOrgMembership(slug)`                     | Update enforces `org:update`; transfer/delete enforce `owner`                             |
| `/admin`, `/admin/users`, `/admin/organizations`, `/admin/billing`                                  | `requirePlatformAdmin()`                         | Requires `role === "admin"` AND `twoFactorEnabled === true`; `404` otherwise              |
| `/api/auth/[...all]`                                                                                | Better Auth + `checkRateLimit()`                 | Rate-limited on sign-in, sign-up, reset, magic link                                       |
| `/api/webhooks/billing`                                                                             | `provider.verifyWebhook(rawBody, signature)`     | Raw-body HMAC verification + idempotent `webhook_events`                                  |
| `/api/v1/projects`, `/api/v1/projects/[id]`                                                         | `authenticateApiKey(req, scope)`                 | SHA-256 hash, not revoked/expired, scope, entitlement, rate limit, quota, org-scoped      |
| `/api/cron/jobs`, `/api/cron/reconcile`                                                             | `CRON_SECRET` Bearer (`timingSafeEqual`)         | Constant-time secret check                                                                |
| `/api/account/export`                                                                               | `getSession()` + `emailVerified`                 | Exports only caller's own non-secret records                                              |
| `/api/dev/email-preview`                                                                            | `NODE_ENV !== "production"`                      | Returns `404` in production                                                               |

### Server Actions

| Action                                                                                                                                                   | Authorization Guard                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `createOrganizationAction`, `switchOrganizationAction`                                                                                                   | `requireVerifiedUser()` / `requireOrgMembership()`                                           |
| `updateOrganizationAction`, `updateAuditRetentionAction`                                                                                                 | `requirePermission(orgId, "org:update")`                                                     |
| `transferOwnershipAction`                                                                                                                                | `requirePermission(orgId, "org:transfer_ownership")`                                         |
| `deleteOrganizationAction`                                                                                                                               | `requirePermission(orgId, "org:delete")` + cancels Stripe sub first                          |
| `inviteMemberAction`, `resendInvitationAction`, `revokeInvitationAction`                                                                                 | `requirePermission(orgId, "member:invite")`                                                  |
| `changeMemberRoleAction`, `removeMemberAction`                                                                                                           | `requirePermission(orgId, "member:update_role" / "member:remove")` + owner/last-owner guards |
| `startCheckoutAction`, `previewPlanChangeAction`, `changePlanAction`, `cancelSubscriptionAction`, `resumeSubscriptionAction`, `openCustomerPortalAction` | `requirePermission(orgId, "billing:manage")`                                                 |
| `createProjectAction`, `updateProjectAction`, `deleteProjectAction`                                                                                      | `requirePermission(orgId, "projects:write")` + `checkLimit()`                                |
| `createApiKeyAction`, `rotateApiKeyAction`, `revokeApiKeyAction`, `createOutgoingWebhookAction`, `deleteOutgoingWebhookAction`                           | `requirePermission(orgId, "api_keys:manage")` + `requireFeature()` + SSRF check              |
| `markNotificationReadAction`, `markAllNotificationsReadAction`, `updateNotificationPreferencesAction`                                                    | `requireVerifiedUser()` + `userId` filter                                                    |
| `deleteAccountAction`                                                                                                                                    | `requireVerifiedUser()` + email confirmation + sole-owner check                              |
| `banUserAction`, `unbanUserAction`, `revokeUserSessionsAction`, `replayWebhookAdminAction`, `grantEntitlementOverrideAction`, `startImpersonationAction` | `requirePlatformAdmin({ throwError: true })` (`404` otherwise)                               |

---

## 3. OWASP & Infrastructure Controls

- **Cross-Tenant Access**: Enforced via `requireOrgMembership()` + `organizationId` filtering + `createTenantDb()` (verified in `tenant.integration.test.ts`).
- **CSRF & Cookies**: Better Auth CSRF + origin validation; `useSecureCookies: NODE_ENV === "production"`; `X-Frame-Options: DENY`.
- **XSS**: React auto-escaping, CSP `default-src 'self'`, no unsanitized user HTML injection.
- **Open Redirect**: `getSafeRedirectUrl()` allow-lists `/app`, `/onboarding`, `/admin`, `/invite`.
- **SSRF**: `validateWebhookUrl()` requires HTTPS and blocks private/loopback/link-local IPs via DNS lookup.
- **Injection**: Parameterized Drizzle ORM queries everywhere; `escapeCsvCell()` neutralizes spreadsheet formula injection.
- **File Uploads**: No user file upload endpoints exist.
- **Client Bundle Secret Scan**: Verified `.next/static/` contains zero server secrets.
