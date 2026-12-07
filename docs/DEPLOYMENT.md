# Deployment & Operations Guide (`docs/DEPLOYMENT.md`)

> **Important**: Never run migrations or tests against a non-local database or live payment keys without explicit approval.

---

## 1. Vercel + Managed PostgreSQL Deployment

### Prerequisites

- **Supabase PostgreSQL** (recommended) or another managed Postgres with separate projects/databases for **Preview** and **Production**.
- Vercel project linked to your Git repository.

### Supabase Database Configuration

In **Supabase Dashboard → Project Settings → Database** (or **Connect**):

1. **`DATABASE_URL` (Runtime on Vercel)** — Use the **Transaction Pooler** URI (port `6543`, host `*.pooler.supabase.com`):
   ```text
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true
   ```
   `src/db/index.ts` automatically disables prepared statements (`prepare: false`), enforces `ssl: "require"`, and caps per-instance pool size (`max: 3`) for serverless + Supabase pooler compatibility.
2. **`DIRECT_URL` (Migrations & Backups)** — Use the **Session Pooler** URI (port `5432`, host `*.pooler.supabase.com`, IPv4-compatible) or Direct URI:
   ```text
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
   `drizzle.config.ts` automatically prefers `DIRECT_URL` over `DATABASE_URL` when running `pnpm db:migrate` (avoid running migrations over port `6543` transaction pooling).

### Vercel Project Settings

- **Framework Preset**: Next.js
- **Node.js Version**: `22.x`
- **Install Command**: `pnpm install`
- **Build Command**: `pnpm build` (run `pnpm db:migrate` separately before promoting Production; `next build` does not require a live database connection)
- **Database Pooling**: Serverless deployments (`VERCEL=1`) or `DATABASE_URL` values containing `pooler` automatically use `max: 3` and `prepare: false` for PgBouncer transaction poolers (Neon/Supabase).

### Environment Variable Separation

| Variable                | Preview                             | Production                             |
| ----------------------- | ----------------------------------- | -------------------------------------- |
| `NODE_ENV`              | `production` (managed by Vercel)    | `production`                           |
| `NEXT_PUBLIC_APP_URL`   | `https://<preview-url>`             | `https://app.yourdomain.com`           |
| `DATABASE_URL`          | Preview Postgres URL                | Production Postgres URL                |
| `BETTER_AUTH_SECRET`    | Preview-only random 32+ char secret | Production-only random 32+ char secret |
| `BETTER_AUTH_URL`       | `https://<preview-url>`             | `https://app.yourdomain.com`           |
| `STRIPE_SECRET_KEY`     | `sk_test_...`                       | `sk_live_...`                          |
| `STRIPE_WEBHOOK_SECRET` | Test webhook secret (`whsec_...`)   | Live webhook secret (`whsec_...`)      |
| `STRIPE_*_PRICE_ID`     | Test price IDs                      | Live price IDs                         |
| `RESEND_API_KEY`        | Test/sandbox key                    | Production verified-domain key         |
| `EMAIL_FROM`            | Sandbox sender                      | `LaunchKit <noreply@yourdomain.com>`   |
| `ENCRYPTION_KEY`        | Preview-only 32-byte key            | Production-only 32-byte key            |
| `CRON_SECRET`           | Preview cron secret                 | Production cron secret                 |

---

## 2. Scheduled Jobs (`vercel.json`)

`vercel.json` configures two cron jobs (Vercel Cron sends `GET` requests with `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is set; `POST` is also supported for manual or Docker triggers):

- `GET /api/cron/jobs` (`0 1 * * *`) — Processes `job_outbox` email retries and signed outgoing webhooks.
- `GET /api/cron/reconcile` (`0 2 * * *`) — Repairs billing subscription drift and purges expired `audit_logs` per each organization's `auditRetentionDays`.

> **Vercel Hobby vs. Pro**: `vercel.json` defaults to daily schedules (`0 1 * * *` and `0 2 * * *`) so it deploys cleanly on Vercel Hobby. On Vercel Pro/Enterprise, you can change `/api/cron/jobs` to `*/5 * * * *` for 5-minute outbox retries.

For Docker/self-hosted deployments, invoke both endpoints from your host cron or scheduler with `Authorization: Bearer $CRON_SECRET`.

---

## 3. Safe Database Migrations & Rollback

1. **Before deploying**:
   - Inspect generated SQL in `src/db/migrations/` (prefer additive migrations; avoid destructive column drops in the same release as code changes).
   - Take a database snapshot/backup.
2. **Apply migrations**:
   ```bash
   DATABASE_URL="<target-db-url>" pnpm db:migrate
   ```
3. **Rollback procedure**:
   - Revert the application deployment in Vercel (instant rollback to previous immutable build).
   - Because additive migrations are backward-compatible with the previous build, the reverted app continues operating cleanly.
   - If a schema change must be undone, restore from the pre-migration snapshot or apply a new forward corrective migration.

---

## 4. Backup & Restore Verification Test

Run periodically against a staging/local restore target (never production):

```bash
# 1. Dump database
pg_dump "$DATABASE_URL" --format=custom --file=backup.dump

# 2. Restore into a clean verification database
createdb launchkit_restore_test
pg_restore --dbname=launchkit_restore_test --no-owner backup.dump

# 3. Verify row counts & schema integrity
psql launchkit_restore_test -c "SELECT count(*) FROM organizations;"
dropdb launchkit_restore_test
```

---

## 5. Docker Production Build

```bash
docker build -t launchkit:latest .
docker run -p 3000:3000 --env-file .env.production launchkit:latest
```

---

## 6. Go-Live Checklist

- [ ] Replace placeholder `/legal/terms` and `/legal/privacy` with counsel-approved copy.
- [ ] Configure custom domain & DNS; verify `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` use `https://`.
- [ ] Verify Resend sending domain (`SPF`, `DKIM`, `DMARC`) and set `EMAIL_FROM`.
- [ ] Create live Stripe products/prices and live webhook endpoint pointing to `https://app.yourdomain.com/api/webhooks/billing`.
- [ ] Set distinct `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, and `CRON_SECRET` in Production.
- [ ] Configure alerts per [docs/ALERTS.md](ALERTS.md) for `/api/health`, `/api/ready`, webhook failures, and email outbox failures.
- [ ] Enable 2FA on all platform `admin` accounts (`/app/account/security`).
