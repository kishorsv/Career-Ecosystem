# Career Twin AI — Production Architecture, Deployment & Operations Guide

> **Honest Status Notice:** Local codebase, SQL migrations (`001`–`007`), resilient AI client, GitHub public REST adapter, distributed Upstash Redis rate-limit adapter, automated tests, and local load-test harness are **implemented and tested locally**. Live hosted Supabase PostgreSQL, OpenAI/Gemini API calls, Upstash Redis, and staging/production cloud deployments **require credentials to be provisioned** in Vercel and Supabase before going live.

---

## 1. Production Architecture

```mermaid
flowchart LR
    U["Student Browser (18+)"] -->|"HTTPS / HttpOnly Cookie"| MW["Next.js 16 proxy.ts (RBAC)"]
    MW --> UI["/career-twin Workspace"]
    MW --> API["Next.js API Route Handlers"]
    API --> RL["Rate Limiter (Upstash Redis / Memory Fallback)"]
    API --> DB["Supabase PostgreSQL (Supavisor Pooler :6543 + RLS)"]
    API --> JOB["career_ai_jobs Queue (Idempotency + Retry)"]
    API --> AI["ai-provider.ts (OpenAI / Gemini + Timeout + Backoff + Circuit Breaker)"]
    API --> GH["external-adapters.ts (GitHub REST API v3 + 6h Cache)"]
    API --> OBS["logger.ts (JSON + Secret Redaction) + @vercel/functions metric()"]
```

---

## 2. Database Schema & Migration Order (Supabase PostgreSQL 15+)

Apply migrations **strictly in order** via Supabase SQL Editor or `supabase db push`:
1. `database/migrations/001_initial_schema.sql` — 21 core tables.
2. `database/migrations/002_rls_and_storage.sql` — RLS helper functions & 5 storage buckets.
3. `database/migrations/003_seed_data.sql` — **Staging/Dev only** (never seed demo credentials in production).
4. `database/migrations/004_monetisation.sql` — Plans, subscriptions, Razorpay orders/webhooks.
5. `database/migrations/005_partnerships_and_growth.sql` — CRM & analytics events.
6. `database/migrations/006_career_twin_ai.sql` — `career_twin_profiles`, `career_recommendations`, `career_pathways`, `career_simulation_history`.
7. `database/migrations/007_career_twin_production.sql` — `career_skill_gaps`, `career_learning_activities`, `career_progress_events`, `career_ai_conversations`, `career_ai_usage`, `career_ai_jobs`, `external_data_cache`, and atomic RPC `commit_career_twin_generation(...)`.

### Connection Pooling for 1,000+ Users
- Use **Supavisor / PgBouncer transaction mode (port `6543`)** via `SUPABASE_POOLER_URL` for serverless API functions (`?pgbouncer=true`).
- Reserve direct connection (port `5432`) strictly for running migrations and `pg_dump` backups.
- Target capacity note: **1,000 registered users** typically translates to **20–60 concurrent active users** at peak (or ~10–30 req/s burst), NOT 1,000 simultaneous LLM generations. Always enforce `AI_RATE_LIMIT_PER_HOUR` + Upstash Redis rate limiting + background jobs (`career_ai_jobs`).

---

## 3. Environment Separation & Required Variables

Maintain **three separate credentials sets**: Local Dev, Staging, and Production. Never commit `.env.local` or secrets to GitHub.

| Variable | Required in Prod? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical HTTPS URL for cookies & metadata. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Browser-safe anon key (enforced by RLS). |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (Server only) | Admin RPC / health probe / server writes. Never `NEXT_PUBLIC_`. |
| `SUPABASE_POOLER_URL` | Recommended | Pooled Postgres connection string (port `6543`). |
| `SESSION_COOKIE_SECRET` | Yes (Server only) | 64-char random hex secret (app fails closed if missing in prod). |
| `ENFORCE_STRICT_DASHBOARD_AUTH` | Yes (`true`) | Blocks unauthenticated `/dashboard/*` and `/career-twin`. |
| `AI_PROVIDER` | Yes | `openai`, `gemini`, or `deterministic_fallback`. |
| `OPENAI_API_KEY` / `GEMINI_API_KEY` / `AI_API_KEY` | Yes for live AI | Server-only LLM API key. |
| `AI_MODEL` | Optional | Default `gpt-4o-mini` / `gemini-2.5-flash`. |
| `AI_TIMEOUT_MS` | Optional | Request timeout (default `12000`, max `30000`). |
| `AI_MAX_RETRIES` | Optional | Exponential backoff retries for `429`/`5xx` (default `2`). |
| `AI_CIRCUIT_COOLDOWN_MS` | Optional | Pause after 3 consecutive failures (default `30000`). |
| `AI_REQUIRE_LIVE_PROVIDER` | Prod (`true`) | Return `503` instead of deterministic fallback if LLM key unset. |
| `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` | Recommended | Distributed cross-instance rate limiting. |
| `GITHUB_TOKEN` | Recommended | Raises GitHub REST API v3 limit from 60 to 5,000 req/hr. |
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ONET_API_KEY`, `COURSERA_API_KEY` | Optional | External job/skills/learning adapters (marked `not_configured` until set). |

---

## 4. External API Integration Status Matrix

| Adapter | Status | Notes |
|---|---|---|
| GitHub Public REST API v3 | **Implemented (Live Public / Optional Token)** | SSRF-safe username validation, 8s timeout, 6h cache, rate-limit `429` handling, source provenance stored. |
| Adzuna Jobs & Internships API | **Adapter Slot — Not Configured** | Requires `ADZUNA_APP_ID` & `ADZUNA_APP_KEY`. Zero fake external listings injected. |
| O*NET Skills Taxonomy API | **Adapter Slot — Not Configured** | Requires `ONET_API_KEY`. Uses documented internal blueprints until configured. |
| Learning Resource Provider | **Adapter Slot — Not Configured** | Requires `COURSERA_API_KEY`. Activities stay labelled `self_reported`. |

---

## 5. Backups, Recovery & Rollback Plan

### Backup Schedule (Hosted Supabase)
1. Enable **daily automated backups** (Supabase Pro+ includes PITR; free/starter schedules daily `pg_dump`).
2. Weekly encrypted logical export verification to separate bucket:
   ```bash
   pg_dump "$DIRECT_DATABASE_URL" --format=custom --no-owner -f career-ecosystem-$(date +%F).dump
   pg_restore --list career-ecosystem-$(date +%F).dump | head -n 40
   ```
3. Run a monthly **staging restore drill** into an ephemeral database and assert row counts on `users`, `career_twin_profiles`, `career_recommendations`, and `work_evidence`.

### Monitoring & Alert Thresholds
- Poll `GET /api/health` every 60s — alert on HTTP `503` or `database_health.reachable === false`.
- Custom Metrics (`@vercel/functions`): `career_twin.generate`, `career_twin.chat`, `career_twin.simulate`, `career_twin.job`, `career_twin.github_sync`, plus `*.duration_ms`.
- Alert triggers:
  - `ai_health.state === "open_circuit"` for > 2 minutes.
  - `career_ai_job_queue.dead_letter > 5`.
  - API `5xx` rate > 1% over 5 minutes or `p95 > 3s`.
  - Daily `career_ai_usage.estimated_cost_usd` exceeding budget cap.

### Rollback Plan
1. **Application Rollback:** Vercel Dashboard → Deployments → promote previous green production deployment (instant traffic switch).
2. **Database Rollback:** Prefer **forward-fix additive migrations** (`008_*.sql`); all `007` tables are additive and backward-compatible with `006` code, so rolling back the Next.js deployment does **not** break schema integrity.
3. **Emergency AI Kill Switch:** Set `AI_PROVIDER=deterministic_fallback` + `AI_REQUIRE_LIVE_PROVIDER=true` to stop outbound LLM spend and serve clean HTTP `503` on AI actions while keeping dashboards, portfolios, and auth 100% online.

---

## 6. Remaining Real-World Limitations (Honest Audit)
1. **Local Storage Mode vs Production Postgres:** Until `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provisioned and `001`–`007` applied, local dev/test persists in `.ce-data/server-db.json` (single-process only — **never deploy file persistence to multi-instance serverless for real traffic**).
2. **Worker Cron Execution:** `career_ai_jobs` persists retries and dead-letter states, but processing retries automatically across cold starts requires wiring a Vercel Schedule / QStash / BullMQ worker against `career_ai_jobs` rows where `status = 'failed_retryable' AND next_retry_at <= NOW()`.
3. **Live LLM & Redis Credentials:** OpenAI/Gemini retry, timeout, circuit-breaker, token/cost tracking, and Upstash Redis code paths are implemented and unit-tested with mocks, but **have not been run against live paid cloud keys** inside this environment.
