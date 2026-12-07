# Operational Alerts & Runbooks (`docs/ALERTS.md`)

## 1. Billing Webhook Failures

- **Signal**: `webhook_events` rows with `status = 'failed'`, or `POST /api/webhooks/billing` returning HTTP `500`.
- **Alert Threshold**: Any `webhook_events` row in `'failed'` state for > 5 minutes, or > 3 `5xx` responses in 5 minutes.
- **Diagnostic Query**:
  ```sql
  SELECT id, provider_event_id, event_type, error_message, created_at
  FROM webhook_events
  WHERE status = 'failed'
  ORDER BY created_at DESC
  LIMIT 25;
  ```
- **Remediation**:
  1. Inspect `error_message` and structured logs by `eventId`.
  2. Fix root cause (e.g. Stripe API outage or missing price ID env var).
  3. Replay failed events from `/admin/billing` or run `POST /api/cron/reconcile` to repair subscription drift.

---

## 2. Email Outbox Failures

- **Signal**: `job_outbox` rows with `job_type = 'email'` and `status = 'failed'` (exhausted 5 exponential-backoff retries), or structured log `"Email delivery failed (non-fatal)"`.
- **Alert Threshold**: Any `job_outbox` row reaching `status = 'failed'`, or > 5% email job failure rate over 15 minutes.
- **Diagnostic Query**:
  ```sql
  SELECT id, idempotency_key, attempts, last_error, next_run_at, created_at
  FROM job_outbox
  WHERE job_type = 'email' AND status IN ('failed', 'pending') AND attempts > 0
  ORDER BY created_at DESC
  LIMIT 25;
  ```
- **Remediation**:
  1. Verify `RESEND_API_KEY` and sender domain verification in Resend dashboard.
  2. Reset `status = 'pending', attempts = 0, next_run_at = NOW()` for recoverable jobs and trigger `POST /api/cron/jobs`.

---

## 3. Readiness & Health Probes

- **Liveness**: `GET /api/health` (must return HTTP `200`).
- **Readiness**: `GET /api/ready` (verifies PostgreSQL `SELECT 1`; returns `503` if database is unreachable).
