# LaunchKit — Multi-tenant SaaS Starter

Production-grade multi-tenant SaaS starter built with Next.js 16.5 (App Router, RSC, TypeScript strict), PostgreSQL + Drizzle ORM, Better Auth, Stripe (behind `BillingProvider`), Tailwind CSS + shadcn/ui, Resend + React Email, Vitest, and Playwright.

## Quick Start (Local)

1. **Install dependencies**:

   ```bash
   pnpm install
   ```

2. **Configure environment variables**:

   ```bash
   cp .env.example .env.local
   ```

3. **Start local PostgreSQL**:

   ```bash
   docker compose up -d
   ```

4. **Apply database migrations and seed**:

   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```

5. **Run the development server**:
   ```bash
   pnpm dev
   ```

## Scripts

- `pnpm dev` — Start Next.js development server
- `pnpm build` — Production build
- `pnpm lint` — Run ESLint
- `pnpm typecheck` — Run TypeScript compiler check
- `pnpm test` — Run Vitest unit/integration tests
- `pnpm format:check` — Check Prettier formatting
- `pnpm db:generate` — Generate Drizzle SQL migrations
- `pnpm db:migrate` — Apply Drizzle SQL migrations
- `pnpm db:seed` — Run idempotent local seed (2 organizations, all roles)
- `pnpm db:reset` — Truncate all tables (local dev/test only)
- `pnpm billing:seed` — Idempotently create Stripe test products and prices

## Local Stripe Webhooks

Forward test-mode Stripe webhook events to the local handler:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/billing
```

Copy the printed `whsec_...` signing secret into `STRIPE_WEBHOOK_SECRET` in `.env.local`.

## Documentation

- [AGENTS.md](AGENTS.md) — Project rules and constraints
- [docs/SPEC.md](docs/SPEC.md) — Architecture, routes, RBAC matrix, ER diagram, billing state machine, and threat model
- [docs/PLAN.md](docs/PLAN.md) — Module-by-module implementation roadmap
