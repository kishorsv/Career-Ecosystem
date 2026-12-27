# Phase 1 — Career Twin AI Existing Project Audit Report

**Audit Date:** 2026-12-27  
**Platform:** Career Ecosystem (`frontend/` — Next.js 16.5.3 App Router, React 19, TypeScript, Tailwind CSS v4)  
**Scope:** Existing repository, APIs, Supabase configuration, database migrations, authentication, AI integration, hardcoded/demo data, security posture, and performance bottlenecks prior to production hardening.

---

## 1. Repository & API Inventory
- **Total API Route Handlers Found:** 47 routes across `/api/auth/*`, `/api/profiles`, `/api/skills`, `/api/opportunities`, `/api/applications`, `/api/problems`, `/api/projects`, `/api/teams`, `/api/assessments/*`, `/api/passport/*`, `/api/company/talent`, `/api/college`, `/api/admin/*`, `/api/billing/*`, `/api/storage/upload`, `/api/notifications`, `/api/public/*`, `/api/ai/mentor`, `/api/health`, and 6 Career Twin routes (`/api/career-twin`, `/generate`, `/recommendations`, `/pathways`, `/simulate`, `/chat`).
- **Existing Test Coverage:** 6 Vitest suites (`25/25` passing): `backend.test.ts`, `billing.test.ts`, `security.test.ts`, `launch.test.ts`, `journeys.test.ts`, `career-twin.test.ts`.

## 2. Supabase Configuration & Environment Check
Boolean presence check performed on active runtime environment (no secret values logged or read):
- `NEXT_PUBLIC_SUPABASE_URL`: **Not set (`false`)**
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: **Not set (`false`)**
- `SUPABASE_SERVICE_ROLE_KEY`: **Not set (`false`)**
- `AI_PROVIDER` / `AI_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY`: **Not set (`false`)**
- `GITHUB_TOKEN`: **Not set (`false`)**
- `UPSTASH_REDIS_REST_URL`: **Not set (`false`)**
- `SESSION_COOKIE_SECRET`: **Not set (`false`)** (production fails closed)
- Only `frontend/.env.example` exists; no `.env.local` is provisioned.

**Conclusion:** Live Supabase PostgreSQL, external LLM APIs, and Redis rate limiting cannot execute end-to-end against real cloud accounts in this local workspace until credentials are supplied.

## 3. Database Tables & Migrations Audit
Existing SQL migrations in `database/migrations/`:
- `001_initial_schema.sql`: Core 21 tables (`users`, `student_profiles`, `company_profiles`, `college_profiles`, `departments`, `skills`, `student_skills`, `opportunities`, `applications`, `projects`, `teams`, `team_members`, `assessments`, `assessment_results`, `work_evidence`, `endorsements`, `notifications`, `subscriptions`, `organisation_verifications`, `audit_logs`, etc.).
- `002_rls_and_storage.sql`: RLS helpers (`current_app_user_id()`, `current_app_role()`) & 5 storage buckets.
- `003_seed_data.sql`: Sample pilot seed records.
- `004_monetisation.sql`: Pricing, subscriptions, orders, invoices, refunds, webhook dedup.
- `005_partnerships_and_growth.sql`: CRM enquiries & activity events.
- `006_career_twin_ai.sql`: 4 Career Twin tables (`career_twin_profiles`, `career_recommendations`, `career_pathways`, `career_simulation_history`) with owner-only RLS.

**Gaps Identified for Production:**
1. Missing tables: `career_skill_gaps`, `career_learning_activities`, `career_progress_events`, `career_ai_conversations`, `career_ai_usage`, async job queue (`career_ai_jobs`), and external provider cache (`external_data_cache`).
2. Missing multi-table PostgreSQL transaction RPC for atomic Career Twin generation.
3. Active server runtime still writes to `frontend/src/lib/server/store.ts` (`.ce-data/server-db.json` + process memory), which is **unsafe for concurrent multi-instance serverless writes or 1,000+ registered users**.

## 4. Authentication & RBAC Audit
- Signed HttpOnly `ce_server_session` cookie (HMAC-SHA256 + `timingSafeEqual`) + Bearer header (tests) + Supabase SSR cookie branch (`getAuthenticatedUser`).
- `NODE_ENV=production` fails closed when `SESSION_COOKIE_SECRET` is missing (verified by test).
- Seeded demo credentials rejected outside `VERCEL_ENV=preview` (verified by test).
- `proxy.ts` enforces role boundaries across `/dashboard/:path*` and `/career-twin`.
- **Gap:** Career Twin APIs return `403` for non-student accounts lacking a student profile, which correctly prevents cross-student access, though audit logging on evidence submissions and provider failures should be added.

## 5. AI Integration Audit
- Existing `career-twin.ts` & `intelligence.ts` call OpenAI/Gemini with plain `fetch`:
  - **Missing:** Request timeouts (`AbortController`), exponential backoff retries on `429`/`5xx`, circuit breaker & provider health tracking, token/cost usage ledger (`career_ai_usage`), async job queue, idempotency keys, and honest `503` degradation when a configured AI provider goes down (currently silently falls back to deterministic text even if the provider failed!).

## 6. Hardcoded Demo Data & Fake Response Audit
- `frontend/src/lib/demo-data.ts` holds clearly labelled sample pilot accounts (disabled outside preview).
- `career-twin.ts` does **not** fabricate student achievements, verified skills, salaries, or job guarantees. Empty student profiles return `missing_profile_prompts`.
- **Gap:** External GitHub, learning resource, jobs, and labour-market data adapters do not exist yet; career pathway blueprints are currently static code definitions.

## 7. Security Findings
- **Strengths:** Security headers + CSP in `next.config.ts`, `poweredByHeader: false`, `Cache-Control: no-store` on `/api/*`, `escapeHtml()`, `isSafeExternalUrl()`, upload MIME/extension/size checks, `logger.ts` secret redaction, strict RLS on all migrations.
- **Gaps to Address:**
  1. In-memory `rate-limit.ts` is per-isolate and resets on serverless cold starts (needs optional Upstash Redis REST backend).
  2. Evidence URL submission from `/career-twin` needs explicit `isSafeExternalUrl` validation + unverified status enforcement (`verified: false`) + audit log entry.
  3. GitHub API integration must strictly validate usernames (no arbitrary URL SSRF!) and enforce timeouts + size/cache limits.

## 8. Performance & Scalability Bottlenecks (1,000+ User Target)
1. `store.ts` rewrites the entire JSON file synchronously (`fs.writeFileSync`) on every mutation — O(N) disk I/O bottleneck under concurrent writes. Must transition to Supabase PostgreSQL + PgBouncer/Supavisor pooling for production.
2. `GET /api/career-twin` returns all recommendations, simulations, and up to 40 chat messages without pagination parameters.
3. Synchronous `POST /api/career-twin/generate` blocks the HTTP request during LLM inference; needs an async job queue (`career_ai_jobs`) with idempotency keys and status polling.
4. No external cache layer (`external_data_cache`) or cache TTL for provider lookups.
5. No load test baseline exists yet for 1,000 registered accounts / concurrent traffic.
