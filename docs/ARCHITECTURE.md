# Architecture & Extension Guide (`docs/ARCHITECTURE.md`)

## System Overview

- **`src/app/`**: Thin App Router pages and API route handlers grouped into `(marketing)`, `(auth)`, `(app)`, and `(admin)`.
- **`src/features/<module>/`**: Domain modules (`auth`, `organizations`, `billing`, `projects`, `dashboard`, `notifications`, `admin`, `api-keys`, `audit-log`, `marketing`) containing `schemas.ts`, `queries.ts`, `actions.ts`, `components/`, and `__tests__/`.
- **`src/lib/`**: Shared singletons and helpers (`env.ts`, `logger.ts`, `auth.ts`, `auth-guards.ts`, `org-guards.ts`, `admin-guards.ts`, `billing/`, `email.ts`, `audit.ts`, `rate-limit.ts`, `error-tracking.ts`).
- **`src/db/`**: Drizzle ORM schema (`src/db/schema/`), committed SQL migrations (`src/db/migrations/`), tenant-scoped access helpers (`src/db/tenant.ts`), seed, and local reset.

---

## How to Add a Plan

1. Add the new plan key to `PlanKey` and `PLAN_CATALOG` in `src/features/billing/plans.ts` (prices in integer minor units + currency code, seat rules, limits, and feature flags).
2. Add any new price ID env vars to `src/lib/env.ts` and `.env.example`.
3. Update `startCheckoutSchema` in `src/features/billing/schemas.ts` and `src/lib/billing/seed-stripe.ts` if the plan is purchasable via Stripe.
4. Run `pnpm test` to verify `entitlements.test.ts` and `plans.test.ts`.

---

## How to Add a Permission

1. Add the permission string to `PERMISSIONS` in `src/features/organizations/permissions.ts`.
2. Grant it to the appropriate roles (`owner`, `admin`, `member`) in `PERMISSION_MATRIX`.
3. Enforce it server-side with `await requirePermission(organizationId, "<new:permission>")` in every corresponding server action, query, and route handler.
4. Add the new permission to the table-driven matrix test in `src/features/organizations/__tests__/permissions.test.ts`.

---

## How to Add a Tenant-Scoped Module

1. **Schema**: Add the table in `src/db/schema/app.ts` with `organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" })` and an index on `organizationId`. Run `pnpm db:generate`.
2. **Feature folder**: Create `src/features/<module>/` with:
   - `schemas.ts` (Zod schemas)
   - `queries.ts` (calls `requirePermission(orgId, ...)` and filters every query by `organizationId`)
   - `actions.ts` (calls `requirePermission(orgId, ...)`, optional `checkLimit()`/`requireFeature()`, and `writeAudit()`)
   - `components/` (responsive UI with loading, empty, and error states)
   - `__tests__/` (including a negative authorization test)
3. **Route**: Add a thin page under `src/app/(app)/app/[orgSlug]/<module>/page.tsx` and link it in `src/components/app-shell.tsx`.
