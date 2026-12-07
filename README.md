# LaunchKit — Multi-tenant SaaS Starter

LaunchKit is a production-ready **multi-tenant B2B SaaS starter kit** built with **Next.js 16.5** (App Router, React Server Components, strict TypeScript), **PostgreSQL + Drizzle ORM**, **Better Auth**, **Stripe**, **Tailwind CSS + shadcn/ui**, **Resend + React Email**, **Vitest**, and **Playwright**.

---

## What Is This For?

Building a SaaS from scratch requires solving the same foundational infrastructure problems before you can ship your actual product:

- **Tenant isolation & RBAC**: Ensuring every database query and server action is scoped to a server-verified organization membership (`owner`, `admin`, `member`).
- **Authentication & security**: Email/password, magic links, Google/GitHub OAuth, 2FA (TOTP), passkeys, session management, rate limiting, CSP headers, and GDPR data export/deletion.
- **Subscription billing**: Plan limits, Stripe Checkout, Customer Portal, idempotent webhook processing, and billing drift reconciliation behind a swappable `BillingProvider` interface.
- **Operational readiness**: Transactional email outbox with retries, signed outgoing webhooks, scoped API keys (`v1` REST API + OpenAPI spec), audit logs with CSV export, platform admin console, health/readiness probes, and Vercel/Docker deployment configs.

LaunchKit gives you this complete, tested foundation out of the box so you can focus on your domain features.

---

## Key Features & Routes

| Area               | Capabilities & Routes                                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Marketing**      | Landing page (`/`), `/features`, `/pricing`, `/faq`, `/changelog`, `/contact`, MDX `/blog`, `/legal/terms`, `/legal/privacy`                        |
| **Authentication** | `/sign-in`, `/sign-up`, `/verify`, `/forgot-password`, `/reset-password`, `/two-factor`, `/invite/[id]`                                             |
| **Account**        | `/app/account/profile`, `/app/account/security` (2FA, passkeys, sessions, GDPR export `/api/account/export` & delete), `/app/account/notifications` |
| **Organizations**  | `/onboarding`, `/app/[orgSlug]`, `/app/[orgSlug]/team` (invites & roles), `/app/[orgSlug]/settings`                                                 |
| **Projects**       | `/app/[orgSlug]/projects` (tenant-scoped CRUD + plan quota enforcement)                                                                             |
| **Billing**        | `/app/[orgSlug]/billing`, `/app/[orgSlug]/billing/success`, `/api/webhooks/billing`                                                                 |
| **API & Webhooks** | `/app/[orgSlug]/api-keys`, `/api/v1/projects`, `/api/v1/projects/[id]`, `/api/v1/openapi.json`                                                      |
| **Audit Log**      | `/app/[orgSlug]/audit-log`, `/app/[orgSlug]/audit-log/export` (CSV)                                                                                 |
| **Platform Admin** | `/admin`, `/admin/users`, `/admin/organizations`, `/admin/billing`                                                                                  |
| **Ops & Cron**     | `/api/health`, `/api/ready`, `/api/cron/jobs`, `/api/cron/reconcile`                                                                                |

---

## Tech Stack

- **Framework**: Next.js 16.5.1 (App Router, RSC, TypeScript strict)
- **Package Manager**: `pnpm` (Node.js LTS v20+ / v22+)
- **Database**: PostgreSQL (local Docker or **Supabase**) + Drizzle ORM with SQL migrations
- **Auth**: Better Auth (`organization`, `admin`, `twoFactor`, `magicLink`, `passkey`)
- **Billing**: Stripe (`BillingProvider` abstraction)
- **UI**: Tailwind CSS v4 + shadcn/ui + React Hook Form + Zod
- **Email**: Resend + React Email
- **Testing**: Vitest (unit & integration) + Playwright (E2E)

---

## Project Structure

```text
├── content/blog/        # MDX blog posts
├── docs/                # Architecture, security, alerts, deployment, and spec docs
├── e2e/                 # Playwright end-to-end tests
├── src/
│   ├── app/             # Next.js App Router pages and API route handlers
│   ├── db/              # Drizzle schema, migrations, tenant DB helper, seed/reset
│   ├── features/        # Feature modules (components, actions, queries, schemas, tests)
│   ├── lib/             # Shared clients (auth, billing, email, env, logger, rate-limit)
│   └── proxy.ts         # Optimistic redirect proxy + x-request-id propagation
├── Dockerfile           # Multi-stage production container
├── vercel.json          # Vercel Cron schedules
└── .env.example         # Environment variable template
```

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js LTS** (v20+ or v22+)
- **pnpm** (`corepack enable` or `npm i -g pnpm`)
- **Docker** (for local PostgreSQL) or a **Supabase** database

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd launchKit
pnpm install
```

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Update `BETTER_AUTH_SECRET` in `.env.local` to a random 32+ character string:

```bash
openssl rand -base64 32
```

All other defaults in `.env.example` work out of the box for local development. When `RESEND_API_KEY` is empty, verification, password-reset, magic-link, and invitation emails are printed to the Next.js server console.

### 3. Start Local PostgreSQL

```bash
docker compose up -d
```

_(Skip this step if you point `DATABASE_URL` / `DIRECT_URL` at a Supabase project instead.)_

### 4. Apply Migrations & Seed Data

```bash
pnpm db:migrate
pnpm db:seed
```

The seed script idempotently creates two organizations (`acme`, `globex`) and sample users (`owner@acme.test`, `admin@acme.test`, `member@acme.test`, `owner@globex.test`), with `owner@acme.test` granted platform `admin` role.

### 5. Run the Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## How to Use LaunchKit

1. **Create an account or sign in**:
   - Visit `/sign-up` to register with email & password (check your server console for the verification link when `RESEND_API_KEY` is unset), or use **Magic Link** at `/sign-in` (including for seeded accounts like `owner@acme.test`).
2. **Create or switch organizations**:
   - New users are guided through `/onboarding` to create their first workspace.
   - Use the workspace switcher inside `/app/[orgSlug]` to move between organizations.
3. **Invite teammates & manage roles**:
   - Go to `/app/[orgSlug]/team` to invite members as `member` or `admin` and accept invitations via `/invite/[id]`.
4. **Create projects, API keys & webhooks**:
   - Manage tenant-scoped resources under `/app/[orgSlug]/projects`.
   - Generate scoped API keys and configure signed outgoing webhooks under `/app/[orgSlug]/api-keys` (or call `/api/v1/projects` with `Authorization: Bearer <api-key>`).
5. **Inspect audit logs & billing**:
   - Review tenant activity and export CSVs at `/app/[orgSlug]/audit-log`.
   - Upgrade plans or open the Stripe Customer Portal at `/app/[orgSlug]/billing`.
6. **Configure account security**:
   - Enable TOTP 2FA, register passkeys, revoke active sessions, export your personal data, or delete your account at `/app/account/security`.
7. **Platform Admin Console**:
   - Users with `users.role = "admin"` (such as `owner@acme.test` from `pnpm db:seed`) can access `/admin` to inspect users, organizations, and billing across the platform.

---

## Deploying to Vercel + Supabase

LaunchKit is pre-configured for **Vercel** + **Supabase PostgreSQL**:

1. **Create a Supabase project** and open **Connect** in the Supabase Dashboard:
   - Copy the **Transaction Pooler** URI (port `6543`, `*.pooler.supabase.com`) for `DATABASE_URL` in Vercel (`src/db/index.ts` automatically sets `prepare: false`, `max: 3`, and `ssl: "require"` for serverless pooler compatibility).
   - Copy the **Session Pooler** URI (port `5432`, `*.pooler.supabase.com`) for `DIRECT_URL` and run migrations:
     ```bash
     DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres" pnpm db:migrate
     ```
2. **Import the repository in Vercel** (Node.js `22.x`, Install: `pnpm install`, Build: `pnpm build`) and configure environment variables (`NEXT_PUBLIC_APP_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `DATABASE_URL`, `CRON_SECRET`, `ENCRYPTION_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, and Stripe keys).
3. **Cron schedules (`vercel.json`)**:
   - `vercel.json` triggers `GET /api/cron/jobs` (`0 1 * * *`) and `GET /api/cron/reconcile` (`0 2 * * *`), which is compatible with both **Vercel Hobby** and **Pro** plans. On Vercel Pro/Enterprise, you can tighten `/api/cron/jobs` to `*/5 * * * *` for 5-minute retries.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the complete preview/production environment matrix, backup/restore procedure, Docker instructions, and go-live checklist.

---

## Local Stripe Webhooks (Optional, Test Mode Only)

To test Stripe Checkout and webhooks locally:

1. Set `STRIPE_SECRET_KEY=sk_test_...` in `.env.local`.
2. Create test products and prices idempotently:
   ```bash
   pnpm billing:seed
   ```
   Copy the printed `STRIPE_*_PRICE_ID` values into `.env.local`.
3. Forward webhook events locally using the Stripe CLI:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/billing
   ```
   Copy the printed `whsec_...` secret into `STRIPE_WEBHOOK_SECRET` in `.env.local`.

---

## Available Scripts

| Command                             | Description                                       |
| ----------------------------------- | ------------------------------------------------- |
| `pnpm dev`                          | Start Next.js development server                  |
| `pnpm build`                        | Build production bundle                           |
| `pnpm start`                        | Start production server                           |
| `pnpm lint`                         | Run ESLint                                        |
| `pnpm typecheck`                    | Run TypeScript compiler (`tsc --noEmit`)          |
| `pnpm test`                         | Run Vitest unit & integration tests               |
| `pnpm test:e2e`                     | Run Playwright end-to-end tests                   |
| `pnpm format` / `pnpm format:check` | Format / check files with Prettier                |
| `pnpm db:generate`                  | Generate Drizzle SQL migrations                   |
| `pnpm db:migrate`                   | Apply Drizzle SQL migrations                      |
| `pnpm db:seed`                      | Run idempotent local database seed                |
| `pnpm db:reset`                     | Truncate all tables (local dev/test only)         |
| `pnpm billing:seed`                 | Idempotently create Stripe test products & prices |

---

## Documentation

- [AGENTS.md](AGENTS.md) — Engineering rules, stack constraints, and definition of done
- [docs/SPEC.md](docs/SPEC.md) — User stories, routes, RBAC matrix, ER diagram, billing state machine, and threat model
- [docs/PLAN.md](docs/PLAN.md) — Module 1–17 implementation roadmap
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Architecture notes and how-to guides (add a plan, permission, or module)
- [docs/SECURITY.md](docs/SECURITY.md) — Security audit, authorization matrix, and OWASP controls
- [docs/ALERTS.md](docs/ALERTS.md) — Webhook and email failure alerts & runbooks
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + Supabase, Docker, migrations, backups, and go-live checklist
