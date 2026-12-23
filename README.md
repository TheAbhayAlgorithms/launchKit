# LaunchKit — Multi-Tenant SaaS Starter

Multi-tenant B2B SaaS starter kit built with Next.js 16.5, PostgreSQL, Drizzle ORM, Better Auth, Stripe, and Resend.

## Key Features

- **Tenant Isolation & RBAC**: Server-verified organization membership (`owner`, `admin`, `member`).
- **Authentication & Security**: Email/password, magic links, Google/GitHub OAuth, 2FA (TOTP), passkeys (`@better-auth/passkey`), and rate limiting.
- **Subscription Billing**: Stripe Checkout, Customer Portal, webhook handling, and plan limits (`src/lib/billing/`).
- **Operational Tooling**: Transactional emails (`@react-email/components` + `resend`), MDX content (`next-mdx-remote`), and Drizzle migrations/seeding.

## Tech Stack

- **Framework**: Next.js 16.5 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4
- **Database & Auth**: PostgreSQL, Drizzle ORM (`drizzle-orm`, `drizzle-kit`), Better Auth
- **Billing & Email**: Stripe, Resend, React Email
- **Testing & Quality**: Vitest, Playwright, ESLint, Prettier, Husky

## Prerequisites

- Node.js 20+ and `pnpm` (`pnpm@10.x` / workspace)
- PostgreSQL (or Docker via `docker-compose.yml`)

## Installation & Running

```bash
git clone https://github.com/TheAbhayAlgorithms/launchKit.git
cd launchKit
pnpm install
cp .env.example .env.local
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Available scripts in `package.json`:

- `pnpm dev` / `pnpm build` / `pnpm start` — Next.js dev, production build, and start
- `pnpm lint` / `pnpm typecheck` / `pnpm format:check` — Quality checks
- `pnpm test` / `pnpm test:e2e` — Vitest unit tests and Playwright E2E tests
- `pnpm db:generate` / `pnpm db:migrate` / `pnpm db:seed` / `pnpm db:reset` — Drizzle database commands
- `pnpm billing:seed` — Seed Stripe billing plans

## Environment Variables

See `.env.example` (`DATABASE_URL`, `DIRECT_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_*_PRICE_ID`, `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `ENCRYPTION_KEY`, `LOG_LEVEL`).

## Tests

```bash
pnpm test
pnpm test:e2e
```

## Folder Structure

```text
.
├── content/            # MDX content
├── docs/               # Project documentation
├── e2e/                # Playwright end-to-end tests
├── src/                # App Router pages, auth, billing, DB schema & seed
├── docker-compose.yml  # Local PostgreSQL container
├── drizzle.config.ts   # Drizzle ORM configuration
└── .env.example        # Environment variable template
```

## Contributing

1. Fork the repository and create a feature branch.
2. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` before opening a pull request.
