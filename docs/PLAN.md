# Implementation Plan (`docs/PLAN.md`)

Build one module at a time, in order. Before starting each module, run `/plan`, read `AGENTS.md`, `docs/SPEC.md`, and `docs/PLAN.md`, and wait for approval before writing code.

---

## Module 1: Foundation ✅ (Completed)

- **Dependencies**: None
- **Tasks**:
  - [x] Scaffold Next.js 16.5.x (App Router, TypeScript strict, pnpm, `src/` layout).
  - [x] Configure Tailwind CSS, shadcn/ui base primitives, light/dark theme provider, design tokens, and base layout.
  - [x] Create route groups: `(marketing)`, `(auth)`, `(app)`, `(admin)`.
  - [x] Implement Zod-validated `src/lib/env.ts` and `.env.example`.
  - [x] Configure ESLint, Prettier, pre-commit hook (Husky + lint-staged), and scripts (`dev`, `lint`, `typecheck`, `test`, `build`).
  - [x] Add `docker-compose.yml` for local PostgreSQL.
  - [x] Add global `error.tsx`, `not-found.tsx`, `loading.tsx`, and structured logger (`src/lib/logger.ts` with secret redaction).
  - [x] Add GitHub Actions CI workflow running `lint`, `typecheck`, `test`, `build`.
- **Acceptance Criteria**:
  - A fresh clone runs with documented commands.
  - A missing env var fails startup with a clear Zod error message.
  - CI steps (`lint`, `typecheck`, `test`, `build`) pass locally.

## Module 2: Database ✅ (Completed)

- **Dependencies**: Module 1
- **Tasks**:
  - [x] Configure Drizzle ORM + PostgreSQL client (`src/db/`).
  - [x] Define schema for Better Auth tables (`users`, `sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`, `two_factors`, `passkeys`) and app tables (`billing_customers`, `subscriptions`, `webhook_events`, `usage_records`, `entitlement_overrides`, `api_keys`, `outgoing_webhooks`, `projects`, `audit_logs`, `notifications`, `job_outbox`, `rate_limits`).
  - [x] Enforce UUIDs, timestamps, explicit FK delete behaviors, unique constraints, and indexes on every `organizationId` column.
  - [x] Create tenant-scoped data access helpers (`createTenantDb`, `withTenantFilter`) so tenant queries cannot omit `organizationId`.
  - [x] Generate committed SQL migrations, idempotent seed script (2 organizations, all roles), and local-only reset script.
- **Acceptance Criteria**:
  - Migrations apply cleanly to an empty database.
  - Seed script runs twice without errors.
  - Integration test proves Organization A cannot read Organization B's rows.

## Module 3: Authentication ✅ (Completed)

- **Dependencies**: Module 2
- **Tasks**:
  - [x] Configure Better Auth (`src/lib/auth.ts`) with email/password + verification, password reset, magic link, Google & GitHub OAuth (safe account linking), TOTP 2FA with backup codes, and passkeys.
  - [x] Implement `requireUser()` and `requireVerifiedUser()` server helpers.
  - [x] Implement PostgreSQL-backed `RateLimiter` (`src/lib/rate-limit.ts`) on sign-in, sign-up, reset, and magic link.
  - [x] Implement minimal `sendEmail()` with console transport for local dev.
  - [x] Build pages: `/sign-up`, `/sign-in`, `/verify`, `/forgot-password`, `/reset-password`, `/two-factor`, `/app/account/security` (session list with revoke, sign out everywhere, change email/password).
  - [x] Enforce no account enumeration, secure cookies, single-use expiring tokens, and allow-listed redirect targets.
- **Acceptance Criteria**:
  - Playwright covers sign-up, verify, sign-in, reset, and 2FA.
  - Protected routes reject anonymous requests on the server.

## Module 4: Teams and Roles ✅ (Completed)

- **Dependencies**: Module 3
- **Tasks**:
  - [x] Enable Better Auth `organization` plugin with invitation emails.
  - [x] Build onboarding org creation (`/onboarding`), unique slug validation, org switcher, and `/app/[orgSlug]` layout.
  - [x] Implement email invitations with role, accept, decline, resend, revoke, and expiry (`/invite/[id]`).
  - [x] Build member list, role change, remove member, leave organization, ownership transfer, and delete organization (typed confirmation).
  - [x] Implement single permission matrix + `requirePermission(orgId, permission)` used by every action/query.
  - [x] Implement `writeAudit()` helper called on every membership/organization change.
  - [x] Enforce edge cases: last owner cannot leave/be demoted; invites work only for invited verified email; removed members lose access on next request; admins cannot modify owners.
- **Acceptance Criteria**:
  - Unit/integration tests cover every role against every permission, plus cross-tenant attempts.

## Module 5: Plans and Checkout ✅ (Completed)

- **Dependencies**: Module 4
- **Tasks**:
  - [x] Create typed plan catalog in config (`free`, `pro`, `business` with minor-unit prices, intervals, seat rules, limits, features).
  - [x] Define `BillingProvider` interface (`ensureCustomer`, `createCheckoutSession`, `createPortalSession`, `updateSubscription`, `cancelSubscription`, `fetchSubscription`, `verifyWebhook`) and implement `StripeBillingProvider` (no Stripe types outside `src/lib/billing/`).
  - [x] Add idempotent script (`pnpm billing:seed`) to create Stripe test products and prices.
  - [x] Build pricing page (`/pricing`) with monthly/yearly toggle and Hosted Checkout flow for the active organization (14-day trial once per org).
  - [x] Enforce: client sends `planKey` + `interval` only; `billing:manage` required; one provider customer per org; checkout success page waits for webhook-synced state.
- **Acceptance Criteria**:
  - Test checkout works end-to-end; duplicate clicks do not create duplicate subscriptions.

## Module 6: Webhooks ✅ (Completed)

- **Dependencies**: Module 5
- **Tasks**:
  - [x] Build `/api/webhooks/billing` verifying Stripe signature against raw body.
  - [x] Store `provider_event_id` in `webhook_events` for idempotent once-only processing.
  - [x] Handle `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `customer.subscription.trial_will_end`, `invoice.paid`, `invoice.payment_failed`, refunds, and disputes.
  - [x] Fetch authoritative object from Stripe rather than trusting event order; upsert in retry-safe transactions.
  - [x] Support failed event inspection & replay (`replayWebhookEvent`) and build `/api/cron/reconcile` drift-repair job.
  - [x] Document local forwarding with Stripe CLI in `README.md`.
- **Acceptance Criteria**:
  - Tests cover bad signature, duplicate event, out-of-order delivery, and handler failure.

## Module 7: Billing Management ✅ (Completed)

- **Dependencies**: Module 6
- **Tasks**:
  - [x] Build `/app/[orgSlug]/billing` showing plan, status, renewal date, seats used, trial countdown, and invoice list.
  - [x] Implement upgrade, downgrade, and interval switch with proration preview before confirming (`previewPlanChangeAction`, `changePlanAction`).
  - [x] Implement cancel at period end, resume, and Customer Portal link (payment methods, tax IDs, invoices).
  - [x] Sync seat count automatically when members join or leave (`syncOrganizationSeats`).
  - [x] Implement past-due banner, grace period countdown, and restricted access state (never delete data).
  - [x] Enforce edge cases: block downgrade below current seats/usage with clear explanation; cancel subscription before deleting an organization.
- **Acceptance Criteria**:
  - Upgrade, downgrade, cancel, resume, and failed payment are verified with Stripe test cards and test clocks.

## Module 8: Entitlements and Usage ✅ (Completed)

- **Dependencies**: Module 7
- **Tasks**:
  - [x] Implement `getEntitlements(orgId)` and `resolveEntitlements()` derived from plan catalog, subscription status, and active `entitlement_overrides`.
  - [x] Implement server-side `requireFeature()` and `checkLimit()`.
  - [x] Implement atomic SQL usage counters per billing period (`consumeUsageQuota` on `usage_records`) preventing races past limits.
  - [x] Add usage meters, 80% and 100% warnings, and upgrade prompts in UI (`UsageMeters`).
  - [x] Add admin entitlement override (`grantEntitlementOverride`) with expiry and audit entry.
- **Acceptance Criteria**:
  - Table-driven test covers every plan and status (`trialing`, `active`, `past_due`, `canceled`, `incomplete`).
  - Concurrency test proves parallel requests cannot exceed a limit.

## Module 9: Dashboard and Settings ✅ (Completed)

- **Dependencies**: Module 8
- **Tasks**:
  - [x] Build app shell (`AppShell`, `CommandPalette`): responsive mobile drawer + desktop sidebar, org switcher, user menu, command palette (`Cmd+K`/`Ctrl+K`), breadcrumbs.
  - [x] Build `/app/[orgSlug]` overview from real data (members, plan, usage, recent activity) + first-run onboarding checklist.
  - [x] Build `/app/[orgSlug]/projects` sample tenant-scoped CRUD resource with search, sort, and pagination.
  - [x] Build profile (`/app/account/profile`), organization (`/app/[orgSlug]/settings`), security (`/app/account/security`), notification (`/app/account/notifications`), and billing (`/app/[orgSlug]/billing`) settings pages.
- **Acceptance Criteria**:
  - Verified at 360px mobile and desktop widths, keyboard-only navigation, in both light and dark themes.

## Module 10: Marketing Site ✅ (Completed)

- **Dependencies**: Module 5 (plan catalog), Module 9 (UI tokens)
- **Tasks**:
  - [x] Build landing (`/`), features (`/features`), pricing (`/pricing`), FAQ (`/faq`), contact (`/contact`), changelog (`/changelog`), MDX blog (`/blog`, `/blog/[slug]`), and placeholder terms/privacy pages (`/legal/terms`, `/legal/privacy`) marked for legal review.
  - [x] Add metadata, Open Graph image (`opengraph-image.tsx`), `sitemap.xml`, `robots.txt`, and JSON-LD structured data.
  - [x] Use static rendering where possible and optimize fonts.
  - [x] Ensure zero invented testimonials, customer logos, or statistics.
- **Acceptance Criteria**:
  - Lighthouse Performance, Accessibility, and SEO scores are 90+ (report actual scores).

## Module 11: Emails and Notifications ✅ (Completed)

- **Dependencies**: Module 3, Module 6
- **Tasks**:
  - [x] Build React Email templates (`verify`, `reset`, `magic-link`, `invite`, `welcome`, `trial-ending`, `payment-succeeded`, `payment-failed`, `plan-changed`, `security-alert`).
  - [x] Configure Resend transport (production), console transport (local), and dev preview route (`/api/dev/email-preview`).
  - [x] Route email sending through `job_outbox` with exponential backoff retries and idempotency keys (`/api/cron/jobs`).
  - [x] Build in-app notification center (`/app/account/notifications`) with read state and user notification preferences.
- **Acceptance Criteria**:
  - Every email template renders in a unit test.
  - Email provider outage never breaks sign-up or webhook processing.

## Module 12: Admin Panel ✅ (Completed)

- **Dependencies**: Module 8, Module 11
- **Tasks**:
  - [x] Enforce platform `admin` role + mandatory 2FA on `(admin)` routes and actions (return `404` for non-admins via `requirePlatformAdmin`).
  - [x] Build user and organization search, subscription/webhook event viewers, ban/unban, session revocation, webhook replay, and entitlement override UI.
  - [x] Implement user impersonation with visible `ImpersonationBanner`, 1-hour time limit, mandatory reason, and audit entry.
  - [x] Build metrics dashboard: signups, active subscriptions, MRR per currency, churn.
- **Acceptance Criteria**:
  - Tests prove non-admins receive `404` on every admin route and action; every mutation writes an audit entry.

## Module 13: API Keys and Public API ✅ (Completed)

- **Dependencies**: Module 8, Module 9
- **Tasks**:
  - [x] Build organization API key management (scopes, expiry, rotation, last-used time, `lk_live_` prefix, SHA-256 hash storage, secret shown once).
  - [x] Build `/api/v1/projects` and `/api/v1/projects/[id]` REST endpoints with Zod validation, cursor pagination, consistent errors, per-key rate limits, idempotency keys, and `/api/v1/openapi.json`.
  - [x] Build signed outgoing webhooks via `job_outbox` with retries and SSRF protection (`validateWebhookUrl`).
- **Acceptance Criteria**:
  - Tests cover revoked, expired, wrong scope, wrong tenant, and rate-limited requests.

## Module 14: Audit Log ✅ (Completed)

- **Dependencies**: Module 4, Module 12, Module 13
- **Tasks**:
  - [x] Ensure append-only `audit_logs` cover auth, membership, billing, API key, and admin actions with recursive secret redaction (`sanitizeAuditMetadata`).
  - [x] Build filterable `/app/[orgSlug]/audit-log` page and CSV export (`/app/[orgSlug]/audit-log/export`) protected against formula injection.
  - [x] Add org-level retention setting (`updateAuditRetentionAction`) and retention cleanup (`purgeExpiredAuditLogs`) in `/api/cron/reconcile`.
- **Acceptance Criteria**:
  - No secrets/tokens are stored; app exposes no update or delete path outside the retention job.

## Module 15: Security Hardening ✅ (Completed)

- **Dependencies**: Modules 1–14
- **Tasks**:
  - [x] Audit authorization on every server action and route handler (documented in `docs/SECURITY.md`).
  - [x] Verify protections for cross-tenant access, CSRF, XSS, open redirect, SSRF, SQL/CSV injection, and file uploads.
  - [x] Configure security headers & CSP (`next.config.ts`), rate limits (including contact form), inspect client bundles for secret exposure, run `pnpm audit`, and upgrade Next.js to `16.5.1`.
  - [x] Implement and test GDPR-style account deletion (`deleteAccountAction`) and data export (`GET /api/account/export`).
  - [x] Report findings first, then fix after approval.
- **Acceptance Criteria**:
  - `docs/SECURITY.md` records each finding, severity, fix, and test.

## Module 16: Testing and Observability ✅ (Completed)

- **Dependencies**: Module 15
- **Tasks**:
  - [x] Fill gaps in unit, integration (real Postgres), and Playwright E2E tests (`e2e/saas-lifecycle.spec.ts`, `src/app/api/__tests__/health.test.ts`).
  - [x] Add error tracking hook (`src/lib/error-tracking.ts`), structured logs with request IDs (`withRequestId` + `src/proxy.ts`), `/api/health`, and `/api/ready`.
  - [x] Document alerts for webhook failures and email failures in `docs/ALERTS.md`.
- **Acceptance Criteria**:
  - Full test suite passes three consecutive runs from a clean database.

## Module 17: Deployment and Docs ✅ (Completed)

- **Dependencies**: Module 16
- **Tasks**:
  - [x] Write deployment guide for Vercel + managed Postgres (`docs/DEPLOYMENT.md`), plus production `Dockerfile` and `.dockerignore`.
  - [x] Document preview vs production env vars, safe migration/rollback steps, and scheduled cron jobs (`vercel.json`).
  - [x] Document backup/restore procedure and go-live checklist (live payment keys, domains).
  - [x] Complete `README.md` and `docs/ARCHITECTURE.md` (how to add a plan, permission, or module).
  - [x] Do not deploy without explicit user approval.
- **Acceptance Criteria**:
  - A new developer can go from `git clone` to a working local app using only `README.md`.
