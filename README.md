# LaunchKit — Multi-tenant SaaS Starter

Production-grade multi-tenant SaaS starter built with **Next.js 16.5** (App Router, RSC, strict TypeScript), **PostgreSQL + Drizzle ORM**, **Better Auth** (`organization`, `admin`, `twoFactor`, `passkey`), **Stripe** (behind a `BillingProvider` interface), **Tailwind CSS + shadcn/ui**, **Resend + React Email**, **Vitest**, and **Playwright**.

---

## Quick Start (Clone to Working Local App)

### Prerequisites

- **Node.js LTS** (v20+ / v22+)
- **pnpm** (`corepack enable` or `npm i -g pnpm`)
- **Docker** (for local PostgreSQL)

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

Update `BETTER_AUTH_SECRET` in `.env.local` to a random 32+ character string (for example: `openssl rand -base64 32`).  
All other defaults in `.env.example` work out of the box for local development (emails print to the server console when `RESEND_API_KEY` is empty).

### 3. Start Local PostgreSQL

```bash
docker compose up -d
```

### 4. Apply Migrations & Seed Data

```bash
pnpm db:migrate
pnpm db:seed
```

This creates two sample organizations (`acme`, `globex`) and users across all roles (`owner@acme.test`, `admin@acme.test`, `member@acme.test`, `owner@globex.test`).

### 5. Run the Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Local Stripe Webhooks (Optional, Test Mode Only)

To test Stripe Checkout and webhooks locally:

1. Set `STRIPE_SECRET_KEY=sk_test_...` in `.env.local`.
2. Create test products/prices idempotently:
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
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + managed Postgres, Docker, migrations, backups, and go-live checklist
