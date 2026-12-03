# Technical Specification (`docs/SPEC.md`)

> **Project**: Multi-tenant SaaS Starter  
> **Stack**: Next.js 16.5.x (App Router, RSC, TypeScript strict), pnpm, Node LTS, PostgreSQL + Drizzle ORM, Better Auth (`organization`, `admin`, `twoFactor`, `passkey`), Stripe behind `BillingProvider`, Tailwind CSS + shadcn/ui, React Hook Form + Zod, Resend + React Email, Vitest, Playwright.  
> **Architecture Decisions**:
>
> - **Billing**: Stripe (test mode) behind `BillingProvider` interface (swappable for Razorpay or others).
> - **Background Jobs & Scheduling**: PostgreSQL-backed `job_outbox` table + HTTP cron endpoints (compatible with Vercel Cron and Docker).
> - **Rate Limiting**: PostgreSQL-backed sliding-window/fixed-window rate limiter behind a `RateLimiter` interface.

---

## 1. User Stories

### Authentication & Account Security

- As a **visitor**, I can sign up with email/password, magic link, or Google/GitHub OAuth, and verify my email before accessing protected features.
- As a **user**, I can reset my password, change my email/password, enroll in TOTP two-factor authentication (with backup codes), register passkeys, and view/revoke active sessions.
- As a **user**, I am protected against account enumeration on sign-in, sign-up, password reset, and magic link requests.

### Organizations, Teams & RBAC

- As a **new user**, I am guided to create my first organization (with a unique slug) during onboarding.
- As a **user**, I can belong to multiple organizations, switch between them via `/app/[orgSlug]`, and have one active organization at a time.
- As an **owner** or **admin**, I can invite members by email with a role (`admin` or `member`), resend/revoke pending invitations, and change member roles or remove members (admins cannot modify owners).
- As an **invited user**, I can accept or decline an invitation only if my verified email matches the invitation email.
- As an **owner**, I can transfer ownership to another member or delete the organization with typed confirmation (which cancels any active subscription first). The last owner cannot leave or be demoted.

### Billing, Subscriptions & Entitlements

- As an **owner** or **admin** with `billing:manage`, I can view plans (Free, Pro, Business) with monthly/yearly pricing and start a Hosted Checkout session for the active organization (with a one-time 14-day trial on Pro).
- As a **billing manager**, I can upgrade, downgrade (blocked if current seats or usage exceed the target plan), switch billing intervals with a proration preview, cancel at period end, resume, and open the Customer Portal to update payment methods, tax IDs, and view invoices.
- As an **organization member**, my access to gated features and resource quotas (e.g., projects, seats, API calls) is enforced server-side based on the organization's plan and subscription status, with 80%/100% usage warnings.

### Product Dashboard & Sample Resource

- As an **organization member**, I can view an overview dashboard (members, plan, usage, recent activity) and manage tenant-scoped `projects` (CRUD, search, sort, pagination) from a responsive, keyboard-accessible UI in light/dark mode.
- As a **user**, I can manage my profile, security, and notification preferences, and view/mark as read my in-app notifications.

### Public API & Audit Log

- As an **owner/admin**, I can create, rotate, and revoke scoped organization API keys (secret shown once, stored hashed) and configure signed outgoing webhooks.
- As an **API consumer**, I can call `/api/v1/projects` with cursor pagination, idempotency keys, and per-key rate limits.
- As an **owner/admin**, I can filter and export (CSV with formula-injection protection) the append-only organization audit log.

### Platform Admin

- As a **platform admin** (with mandatory 2FA), I can search users and organizations, view subscriptions and webhook events, replay failed webhooks, ban/unban users, revoke sessions, grant time-boxed entitlement overrides, view SaaS metrics (signups, active subscriptions, MRR per currency, churn), and impersonate users with a visible banner, time limit, reason, and audit log entry.
- As a **non-admin**, any attempt to access `/admin` routes or admin server actions returns `404`.

---

## 2. Route Map

### `(marketing)` — Public Marketing Site

| Route                            | Rendering        | Description                                             |
| -------------------------------- | ---------------- | ------------------------------------------------------- |
| `/`                              | Static / ISR     | Landing page                                            |
| `/features`                      | Static           | Feature overview                                        |
| `/pricing`                       | Static / Dynamic | Pricing table from plan catalog (monthly/yearly toggle) |
| `/faq`                           | Static           | Frequently asked questions                              |
| `/contact`                       | Static + Action  | Contact form                                            |
| `/changelog`                     | Static           | Product changelog                                       |
| `/blog`, `/blog/[slug]`          | Static (MDX)     | MDX blog posts                                          |
| `/legal/terms`, `/legal/privacy` | Static           | Placeholder legal pages marked for legal review         |
| `/sitemap.xml`, `/robots.txt`    | Static/Route     | SEO metadata                                            |

### `(auth)` — Authentication

| Route              | Access                      | Description                                        |
| ------------------ | --------------------------- | -------------------------------------------------- |
| `/sign-in`         | Public (redirect if authed) | Email/password, magic link, OAuth, passkey sign-in |
| `/sign-up`         | Public (redirect if authed) | Registration                                       |
| `/verify`          | Public / Authed             | Email verification status & resend                 |
| `/forgot-password` | Public                      | Request password reset                             |
| `/reset-password`  | Public (token)              | Complete password reset                            |
| `/two-factor`      | Partial session             | TOTP / backup code challenge                       |
| `/invite/[token]`  | Public / Authed             | Accept or decline organization invitation          |

### `(app)` — Tenant Application

| Route                        | Access                                      | Description                                               |
| ---------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| `/app`                       | Verified User                               | Redirects to active org `/app/[orgSlug]` or `/onboarding` |
| `/onboarding`                | Verified User                               | Create first organization                                 |
| `/app/[orgSlug]`             | Org Member                                  | Organization overview dashboard                           |
| `/app/[orgSlug]/projects`    | Org Member                                  | Sample tenant-scoped CRUD resource                        |
| `/app/[orgSlug]/team`        | Org Member                                  | Members list, invitations, role management                |
| `/app/[orgSlug]/billing`     | Org Member (`billing:manage` for mutations) | Plan, usage, seats, invoices, checkout/portal             |
| `/app/[orgSlug]/api-keys`    | Org Admin/Owner                             | API keys & outgoing webhooks                              |
| `/app/[orgSlug]/audit-log`   | Org Admin/Owner                             | Filterable audit log & CSV export                         |
| `/app/[orgSlug]/settings`    | Org Member / Admin                          | Org settings (name, slug, delete org)                     |
| `/app/account/profile`       | Verified User                               | User profile                                              |
| `/app/account/security`      | Verified User                               | Password, 2FA, passkeys, active sessions                  |
| `/app/account/notifications` | Verified User                               | In-app notification center & preferences                  |

### `(admin)` — Platform Admin

| Route                  | Access                               | Description                                           |
| ---------------------- | ------------------------------------ | ----------------------------------------------------- |
| `/admin`               | Platform Admin + 2FA (404 otherwise) | Metrics overview                                      |
| `/admin/users`         | Platform Admin + 2FA                 | Search users, ban/unban, impersonate, revoke sessions |
| `/admin/organizations` | Platform Admin + 2FA                 | Search orgs, entitlement overrides                    |
| `/admin/billing`       | Platform Admin + 2FA                 | Subscriptions & failed webhook replay                 |

### `/api` — API & System Endpoints

| Route                   | Auth                   | Description                                      |
| ----------------------- | ---------------------- | ------------------------------------------------ |
| `/api/auth/[...all]`    | Public / Session       | Better Auth handler                              |
| `/api/webhooks/billing` | Provider Signature     | Stripe raw-body webhook handler                  |
| `/api/v1/projects`      | Org API Key (`Bearer`) | Public REST API (list/create)                    |
| `/api/v1/projects/[id]` | Org API Key (`Bearer`) | Public REST API (get/patch/delete)               |
| `/api/v1/openapi.json`  | Public                 | OpenAPI 3.1 specification                        |
| `/api/cron/jobs`        | Cron Secret            | Process `job_outbox` (emails, outgoing webhooks) |
| `/api/cron/reconcile`   | Cron Secret            | Billing drift reconciliation & audit retention   |
| `/api/health`           | Public                 | Liveness check                                   |
| `/api/ready`            | Public                 | Readiness check (DB connectivity)                |

---

## 3. Permission Matrix

Organization roles: `owner`, `admin`, `member`.  
Platform role: `platform_admin` (separate from organization roles; requires 2FA; non-admins receive `404`).

| Permission Key           | `owner` | `admin` | `member` | Notes                                                                |
| ------------------------ | ------- | ------- | -------- | -------------------------------------------------------------------- |
| `org:read`               | Yes     | Yes     | Yes      | View org dashboard & metadata                                        |
| `org:update`             | Yes     | Yes     | No       | Update org name/slug/settings                                        |
| `org:delete`             | Yes     | No      | No       | Requires typed confirmation; cancels subscription first              |
| `org:transfer_ownership` | Yes     | No      | No       | Transfer `owner` role to another member                              |
| `member:read`            | Yes     | Yes     | Yes      | View member list                                                     |
| `member:invite`          | Yes     | Yes     | No       | Invite `admin` or `member` (cannot invite `owner`)                   |
| `member:update_role`     | Yes     | Yes*    | No       | *Admins cannot modify or demote owners; last owner cannot be demoted |
| `member:remove`          | Yes     | Yes*    | No       | *Admins cannot remove owners; last owner cannot leave                |
| `billing:read`           | Yes     | Yes     | Yes      | View current plan, usage, and status                                 |
| `billing:manage`         | Yes     | Yes     | No       | Start checkout, change plan, cancel/resume, open portal              |
| `projects:read`          | Yes     | Yes     | Yes      | Read tenant projects                                                 |
| `projects:write`         | Yes     | Yes     | Yes      | Create/update/delete tenant projects (subject to plan limits)        |
| `api_keys:read`          | Yes     | Yes     | No       | View API key metadata (never raw secret)                             |
| `api_keys:manage`        | Yes     | Yes     | No       | Create, rotate, revoke API keys & outgoing webhooks                  |
| `audit:read`             | Yes     | Yes     | No       | View & export organization audit logs                                |

---

## 4. Data Model & Mermaid ER Diagram

All tenant-owned tables include `organization_id` (indexed, FK with explicit delete behavior) and are queried exclusively through tenant-scoped data access helpers that require a server-verified `organizationId`. Money is stored as `integer` minor units alongside a 3-letter `currency` code.

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o{ accounts : "links"
    users ||--o{ verifications : "verifies"
    users ||--o{ two_factors : "enrolls"
    users ||--o{ passkeys : "registers"
    users ||--o{ members : "joins"
    users ||--o{ notifications : "receives"

    organizations ||--o{ members : "has"
    organizations ||--o{ invitations : "sends"
    organizations ||--o| billing_customers : "maps to"
    organizations ||--o| subscriptions : "holds"
    organizations ||--o{ usage_records : "tracks"
    organizations ||--o{ entitlement_overrides : "receives"
    organizations ||--o{ api_keys : "owns"
    organizations ||--o{ outgoing_webhooks : "configures"
    organizations ||--o{ projects : "owns"
    organizations ||--o{ audit_logs : "records"

    users {
        uuid id PK
        text email UK
        boolean email_verified
        text name
        text role "user | admin"
        boolean banned
        boolean two_factor_enabled
        timestamp created_at
    }

    organizations {
        uuid id PK
        text name
        text slug UK
        integer audit_retention_days
        timestamp created_at
    }

    members {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        text role "owner | admin | member"
        timestamp created_at
    }

    invitations {
        uuid id PK
        uuid organization_id FK
        text email
        text role
        text status "pending | accepted | declined | revoked"
        uuid inviter_id FK
        timestamp expires_at
    }

    billing_customers {
        uuid id PK
        uuid organization_id FK,UK
        text provider "stripe"
        text provider_customer_id UK
        timestamp created_at
    }

    subscriptions {
        uuid id PK
        uuid organization_id FK,UK
        text provider "stripe"
        text provider_subscription_id UK
        text plan_key "free | pro | business"
        text interval "month | year"
        text status "trialing | active | past_due | canceled | incomplete"
        integer seats
        integer unit_amount_minor
        text currency
        boolean cancel_at_period_end
        timestamp current_period_end
        timestamp trial_end
        timestamp grace_period_end
    }

    webhook_events {
        uuid id PK
        text provider "stripe"
        text provider_event_id UK
        text event_type
        text status "pending | processed | failed"
        text error_message
        jsonb payload
        timestamp processed_at
    }

    usage_records {
        uuid id PK
        uuid organization_id FK
        text metric_key
        text period_key "YYYY-MM"
        integer count
        timestamp updated_at
    }

    entitlement_overrides {
        uuid id PK
        uuid organization_id FK
        text feature_or_limit_key
        jsonb value
        text reason
        uuid granted_by FK
        timestamp expires_at
    }

    api_keys {
        uuid id PK
        uuid organization_id FK
        text name
        text prefix
        text key_hash UK
        text[] scopes
        timestamp last_used_at
        timestamp expires_at
        timestamp revoked_at
    }

    outgoing_webhooks {
        uuid id PK
        uuid organization_id FK
        text url
        text secret_encrypted
        text[] events
        boolean enabled
    }

    projects {
        uuid id PK
        uuid organization_id FK
        text name
        text description
        text status
        uuid created_by FK
        timestamp created_at
    }

    audit_logs {
        uuid id PK
        uuid organization_id FK
        uuid actor_id
        text action
        text target_type
        text target_id
        text ip_address
        text user_agent
        jsonb metadata
        timestamp created_at
    }

    notifications {
        uuid id PK
        uuid user_id FK
        uuid organization_id FK
        text type
        text title
        text body
        timestamp read_at
        timestamp created_at
    }

    job_outbox {
        uuid id PK
        text job_type "email | outgoing_webhook"
        text idempotency_key UK
        jsonb payload
        text status "pending | processing | completed | failed"
        integer attempts
        timestamp next_run_at
    }

    rate_limits {
        text key PK
        integer count
        timestamp window_reset_at
    }
```

---

## 5. Billing State Machine

Subscription state changes **only** via verified provider webhooks (or the reconciliation job fetching authoritative provider state).

```mermaid
stateDiagram-v2
    [*] --> free: Organization created (default Free plan, 3 seats)

    free --> incomplete: Checkout started (awaiting payment/webhook)
    free --> trialing: Checkout completed with 14-day trial (first time per org)
    free --> active: Checkout completed (no trial)

    incomplete --> active: invoice.paid / subscription.updated
    incomplete --> trialing: subscription.created (trialing)
    incomplete --> canceled: Checkout expired / failed

    trialing --> active: Trial ends & invoice.paid
    trialing --> past_due: Trial ends & invoice.payment_failed
    trialing --> canceled: Canceled before trial end

    active --> active: Plan upgrade / downgrade / interval switch / seat sync
    active --> past_due: invoice.payment_failed (starts grace period)
    active --> canceled: subscription.deleted (immediate or at period end)

    past_due --> active: invoice.paid (retry succeeds)
    past_due --> restricted: Grace period expires (read-only / downgraded entitlements, data preserved)
    restricted --> active: invoice.paid
    restricted --> canceled: subscription.deleted

    canceled --> active: New checkout completed
```

---

## 6. Threat Model

| Threat                                  | Mitigation                                                                                                                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Cross-tenant data access (IDOR)**     | Every tenant-owned table has `organizationId`. All queries use tenant-scoped helpers requiring server-verified `membership`. `proxy.ts` is optimistic-only; every server action, RSC query, and route handler re-verifies auth + membership + `requirePermission()`. |
| **Account enumeration**                 | Sign-in, sign-up, password reset, and magic link return generic responses and uniform timing.                                                                                                                                                                        |
| **Privilege escalation (RBAC / Admin)** | Single permission matrix enforced server-side. Admins cannot modify owners; last owner cannot leave/demote. Platform admin requires `role === 'admin'` AND 2FA enabled; non-admins receive `404` on all `/admin` routes and actions.                                 |
| **Webhook spoofing & replay**           | Verify Stripe signature against raw request body. Store `provider_event_id` with unique constraint in `webhook_events` to guarantee idempotency. Fetch current object from provider instead of trusting event ordering.                                              |
| **Client price/plan tampering**         | Client sends only `planKey` + `interval`. Server resolves price IDs from config.                                                                                                                                                                                     |
| **Race conditions on usage limits**     | Atomic SQL `INSERT ... ON CONFLICT DO UPDATE ... WHERE count < limit` inside a transaction.                                                                                                                                                                          |
| **SSRF via outgoing webhooks**          | Validate URLs (HTTPS only, reject private/loopback/link-local IPs via DNS resolution check before connecting, disable redirects or re-validate).                                                                                                                     |
| **CSV formula injection**               | Prefix cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with a single quote `'` on audit log CSV export.                                                                                                                                                           |
| **Secret leakage**                      | Zod env validation at startup, `.env.example` kept current, API keys stored as SHA-256 hashes (shown once), structured logger redacts `authorization`, `cookie`, `token`, `secret`, `password`.                                                                      |
| **Open redirect & CSRF**                | Allow-list redirect targets (`/` or `/app/...`). Better Auth CSRF protection + SameSite cookies + origin checks on state-changing routes.                                                                                                                            |
