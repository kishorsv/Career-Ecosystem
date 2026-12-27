# Stage 6 — Production Readiness Audit & Deployment Guide

> **Release Status:** **Tested Deployment Candidate** (NOT cleared for live payments or public production traffic until external cloud credentials, database migrations, distributed rate limiting, and legal/GST sign-off listed in Section 7 are completed.)

## 1. Completed Features (Stages 1–6)
- **Public Platform:** Home, About, How It Works, Features, For Students, For Companies, For Colleges, dynamic database-backed Pricing (`/pricing`), Contact, Privacy, Terms, Login, Register, `robots.txt`, `sitemap.xml`, custom `404`, `error.tsx`, and `global-error.tsx`.
- **Four Role Dashboards:** Student (`15` tabs incl. AI Career Mentor, Readiness Tracker, Work Proof Passport, Billing & Plans), Company (`11` tabs incl. Talent Discovery, Problem Exchange, Featured/Sponsored Boosts, Billing & Plans), College (`12` tabs incl. CSV reports, Endorsements, Billing & Plans), and Admin (`10` tabs incl. Verification Queue, Moderation, Subscriptions, Live Revenue & Pricing Manager).
- **Backend, Auth, Storage & Security:** 31 Next.js 16 App Router API endpoints (`frontend/src/app/api/**`), Node.js boundary `proxy.ts`, `/auth/callback`, `scrypt` password hashing, HMAC-SHA256 `HttpOnly` sessions, fail-closed `SESSION_COOKIE_SECRET` in production, demo account lock outside `VERCEL_ENV=preview`, role-scoped Supabase Storage validation (`5 MB` images / `10 MB` docs), and structured JSON logging (`src/lib/server/logger.ts`) with automatic secret redaction.
- **Stage 5 Monetisation:** 8 configurable tiers across Student (`Free`, `Premium`), Company (`Starter`, `Growth`, `Enterprise`), and College (`Campus`, `Institution Pro`, `Institution Enterprise`), 3 paid add-ons with transparent `Featured`/`Sponsored` labels, server-side INR + 18% GST calculation, Razorpay HMAC-SHA256 order verification & raw-body webhook deduplication, sequential GST-ready invoices, refunds, cancellations, renewals, and live DB-computed Admin Revenue metrics.
- **Stage 6 Production Hardening:** Security headers & CSP (`frontend/next.config.ts`), `poweredByHeader: false`, `Cache-Control: no-store` on `/api/*`, HTML XSS escaping & `default-src 'none'` CSP on printable invoices, `http:`/`https:`/`/` URL validation, bounded rate-limit bucket pruning (`MAX_BUCKETS = 2000`), pagination (`?page=&limit=`, clamped `<= 100`) on `/api/opportunities`, `/api/applications`, and `/api/company/talent`, WCAG 2.2 AA skip link + `<main id="main-content">` + `:focus-visible` outlines, and `frontend/vercel.json`.

## 2. Security Audit Findings & Fixes Applied
| Finding | Severity | Resolution |
|---|---|---|
| Raw interpolation of `customer_name` / `line_item` in printable HTML invoice (`/api/billing/invoices/[id]?format=html`) | High (Stored XSS) | Added `escapeHtml()` on every dynamic HTML field and set `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'` + `X-Content-Type-Options: nosniff`. |
| Unvalidated URL schemes (`javascript:`, `data:`) accepted on profile/project links | High (Stored XSS) | Added `isSafeExternalUrl()` in `src/lib/server/security.ts` and enforced `safeUrlField` in Zod schemas (`src/lib/server/validation.ts`). |
| Missing HTTP security headers & exposed `X-Powered-By` | Medium | Added `poweredByHeader: false`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`, and `/api/*` `no-store` in `frontend/next.config.ts`. |
| Unbounded in-memory rate-limit map | Medium (DoS) | Added `pruneExpiredBuckets()` when `buckets.size > 2000` in `src/lib/server/rate-limit.ts`. |
| Hardcoded dev cookie signing fallback in production | Critical | `src/lib/server/auth.ts` now fails closed (`verifySessionToken -> null`, `signSessionToken` throws) when `NODE_ENV=production` lacks `SESSION_COOKIE_SECRET`. |
| Public seeded demo credentials active in production | Critical | `src/app/api/auth/login/route.ts` rejects seeded demo logins whenever `process.env.VERCEL_ENV !== "preview"`. |
| Missing `Secure` cookie logic for local HTTP vs HTTPS Vercel | Low | Added `shouldUseSecureCookie()` enabling `Secure` on `VERCEL=1` or `https://` `NEXT_PUBLIC_APP_URL`. |

## 3. Verified Test & Build Results
- **Vitest Automated Suites (`cd frontend && npm test`):** `3 passed (3)` files, **`16 passed (16)`** tests (`task-1253`, exit `0`):
  - `src/lib/server/__tests__/backend.test.ts` (`8` tests): Auth, RBAC proxy, `admin` self-registration `403`, demo-login production block, missing `SESSION_COOKIE_SECRET` fail-closed test, cross-role CRUD, passport privacy, quiz grading & cap, uploads, AI mentor fallback, rate limits.
  - `src/lib/server/__tests__/billing.test.ts` (`4` tests): 8 configurable plans, role boundaries, server-side GST, HMAC tamper reject, idempotent verify & invoicing, `60/hr` Student Premium AI quota, webhook HMAC & replay dedupe, Sponsored listing sorting, failures, renewals (`past_due`), cancellations, refunds, dynamic admin pricing, `verified_live_revenue_inr === 0`.
  - `src/lib/server/__tests__/security.test.ts` (`4` tests): XSS escaping, URL scheme rejection, HTML invoice escaping + CSP, pagination clamping & bucket pruning, security headers, `robots.txt` / `sitemap.xml`.
- **TypeScript & ESLint (`cd frontend && npm run lint`):** Exited `0` (`LINT_AND_TSC_OK`, `task-1253`).
- **Next.js 16 Production Build (`cd frontend && npm run build`):** Exited `0`, compiling `58/58` static/dynamic routes with zero Turbopack warnings (`BUILD_OK`, `task-1253`).
- **Live Server & Multi-Role Headless Chrome E2E (`verify-e2e.mjs` against `next start -p 3155`, `ENFORCE_STRICT_DASHBOARD_AUTH=true`, `VERCEL_ENV=preview`, random `SESSION_COOKIE_SECRET`):** Exited `0` (`task-1294`):
  - Verified `/api/health` (`200`), security headers (`X-Powered-By` stripped, `nosniff`, `DENY`, `frame-ancestors 'none'`, `no-store`), `/robots.txt` (`200`), `/sitemap.xml` (`200`), `404`, auth & RBAC redirects, upload validation, AI Mentor interactive UI flow, full Stage 5 sandbox billing lifecycle, and `1440px`/`390px` responsive sweeps (`overflowX: false`, `0` console/page errors) across Home, Pricing, Login, Register, Public Passport, Student (`15` tabs), Company (`11` tabs), College (`12` tabs), and Admin (`10` tabs).

## 4. Performance & Accessibility Findings
- **Measured Build Output:** Next.js 16 Turbopack compiled `58/58` routes in `8.0s` (static prerender `1526ms`), code-splitting every public page and all 4 dashboards cleanly; public marketing pages are statically prerendered (`○`), while API routes and auth callbacks run dynamically (`ƒ`).
- **Pagination:** List endpoints `/api/opportunities`, `/api/applications`, and `/api/company/talent` support bounded `?page=&limit=` (`max 100`) with `pagination` metadata.
- **Accessibility (WCAG 2.2 AA baselines):** Added skip-to-content link (`ce-skip-link`), semantic `<main id="main-content">` landmark, `aria-label` + `aria-current="page"` navigation states, and visible `:focus-visible` outlines (`#0d7480`, `2px` offset) in `dashboard.css` & `DashboardShell.tsx`. Full automated `axe-core` audit across every modal/chart state and manual screen-reader (NVDA/VoiceOver) pass remain recommended before public launch.

## 5. Deployment Instructions (Vercel + Supabase + Razorpay)

### A. Supabase (Database, Auth & Storage)
1. Create a Supabase PostgreSQL project (choose `ap-south-1` Mumbai region for India-first latency).
2. Run SQL migrations in exact order via SQL Editor or `psql "$DATABASE_URL"`:
   1. `database/migrations/001_initial_schema.sql`
   2. `database/migrations/002_rls_and_storage.sql`
   3. `database/migrations/003_seed_data.sql`
   4. `database/migrations/004_monetisation.sql`
3. Configure Auth Site URL & Redirect URLs (`https://<your-domain>/auth/callback`) plus production SMTP sender.
4. Enable Automated Daily Backups / Point-in-Time Recovery (PITR) on Supabase Pro, plus schedule off-site encrypted `pg_dump` exports (`pg_dump --format=custom "$DATABASE_URL" > ce-backup-YYYY-MM-DD.dump`) stored in versioned object storage. Verify restore quarterly onto a staging database.

### B. Vercel (`frontend/` Root Directory)
1. Connect GitHub repository `https://github.com/kishorsv/Career-Ecosystem` and set **Root Directory** to `frontend`. (`frontend/vercel.json` sets `maxDuration: 30` on `src/app/api/**/*.ts`.)
2. Set environment variables in Vercel Project Settings (**Production** scope — NEVER commit secrets to GitHub):

| Variable | Visibility | Production Requirement |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public | `https://<your-custom-domain>` (enables HTTPS cookie `Secure` flag & sitemap URLs) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | Server-only service key (required for server uploads & admin writes) |
| `SESSION_COOKIE_SECRET` | **Secret** | Random 64-char hex (`openssl rand -hex 32`) — app fails closed without it |
| `ENFORCE_STRICT_DASHBOARD_AUTH` | Config | `true` |
| `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` | **Secret** | Optional (`openai` or `gemini`; defaults safely to `deterministic_fallback`) |
| `RAZORPAY_MODE` | Config | `sandbox_local` initially; `test` for Razorpay test keys; `live` after legal sign-off |
| `LIVE_PAYMENTS_ENABLED` | Config | `false` initially; `true` ONLY after test-mode verification & legal review |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | **Secret** | Merchant keys from Razorpay Dashboard |
| `RAZORPAY_WEBHOOK_SECRET` | **Secret** | Webhook HMAC secret configured at `https://<your-domain>/api/billing/webhooks/razorpay` |
| `GST_RATE_PCT` | Config | `18` |

3. Attach your custom domain in Vercel Domains (automatic TLS/HTTPS renewal) and keep `VERCEL_ENV` unset/managed by Vercel (`production` automatically disables seeded demo logins!).
4. Verify `/api/health` returns `database_mode: "supabase_postgresql"` and zero errors in Vercel Runtime Logs.
5. **Rollback Plan:** In Vercel Deployments, promote the previous Ready deployment instantaneously if a post-deploy smoke test fails. For database changes, always apply additive migrations first and keep a fresh pre-migration `pg_dump`.

## 6. Incomplete Items Blocking Live Production Launch
1. **Live Supabase Credentials & Migration Execution:** `001`–`004` SQL migrations and live Auth/Storage/RLS checks have not yet been executed against a remote Supabase project.
2. **Distributed Rate Limiter & Shared Error Sink:** `rate-limit.ts` is in-memory per serverless instance; replace with Upstash Redis before multi-region scaling, and forward `logServerEvent` output to a Vercel Log Drain / Sentry.
3. **Production SMTP & OAuth:** Live verification and password-reset email delivery require Supabase SMTP configuration.
4. **Live Razorpay & Legal/Tax Compliance:** Real charges remain intentionally disabled (`LIVE_PAYMENTS_ENABLED=false`) pending merchant KYC, GSTIN/SAC invoice display, RBI recurring e-mandate compliance, Terms/Refund policy counsel review, and live test-key webhook verification.
5. **Manual Accessibility & Browser Matrix:** Automated `axe-core` scan on interactive modals, Safari/Firefox cross-browser testing, and NVDA/VoiceOver screen-reader verification were not run offline.
6. **External LLM Key:** AI Career Mentor runs in honest `deterministic_fallback` mode until `AI_API_KEY` is supplied.
7. **Legacy `backend/` Directory:** Unwired Python FastAPI scaffold preserved separately; not required for the Next.js App Router deployment.
