# Project: Multi-tenant SaaS starter

## Stack (do not substitute without asking)

- Next.js 16.5.x, App Router, React Server Components, TypeScript strict
- pnpm; Node LTS
- PostgreSQL + Drizzle ORM with committed SQL migrations
- Better Auth (organization, admin, two-factor, passkey plugins)
- Stripe behind a BillingProvider interface
- Tailwind CSS + shadcn/ui; React Hook Form + Zod
- Resend + React Email
- Vitest (unit, integration), Playwright (end to end)

## Structure

- src/app: routes only; keep pages thin
- src/features/<module>: components, actions, queries, schemas, tests
- src/lib: shared clients (db, auth, billing, email, logger, env)
- src/db: schema and migrations

## Non-negotiable rules

- Every tenant-owned row has organizationId. Every query on it filters by the organizationId taken from a server-verified membership, never from the client alone.
- Authorize inside each server action, route handler and query. proxy.ts is only for optimistic redirects, never the security boundary.
- Validate all external input with Zod. Validate env vars at startup.
- No `any`, no @ts-ignore, no secrets in code or logs. Keep .env.example current.
- Money is stored as integer minor units with a currency code.
- Subscription state changes only from verified provider webhooks.
- Every UI has loading, empty and error states, works on mobile, and is keyboard accessible.
- Check official docs for the installed version before using a library API.

## Definition of done

- pnpm lint, pnpm typecheck, pnpm test and pnpm build all pass.
- New behaviour has tests, including a negative authorization test.
- docs/PLAN.md and README.md are updated.
- Report what was built, what was verified, and what was not.

## Ask first

- Adding a dependency, changing the schema destructively, deleting files, running anything against a non-local database or live payment keys.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
