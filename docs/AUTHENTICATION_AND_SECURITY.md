# Career Ecosystem — Authentication Flow, Security & Known Incomplete Items

## 1. Authentication & Session Lifecycle
1. **Registration (`POST /api/auth/register`):** Accepts `student`, `company`, or `college` only (`admin` attempts return HTTP `403` and append `ADMIN_SELF_REGISTER_BLOCKED` to `audit_logs`). Enforces `is_adult_verified = true` (`18+` pilot gate) and `consent_accepted = true`.
2. **Email Verification (`/auth/callback` & `POST /api/auth/verify-email`):** Exchanges Supabase PKCE auth codes on `/auth/callback` and supports verification dispatch.
3. **Sign-In (`POST /api/auth/login`):** Rate-limited (`20 req/min/IP`). Sets an `HttpOnly; SameSite=Lax` signed cookie (`ce_server_session`) using HMAC-SHA256 (or Supabase SSR cookies when Supabase env vars are configured).
4. **Password Reset (`POST /api/auth/reset-password`):** Rate-limited recovery dispatch without disclosing account existence.
5. **Route & API Protection:**
   - **Browser Proxy (`frontend/src/proxy.ts`):** Next.js 16 boundary proxy inspects signed session cookies on `/dashboard/:path*` and redirects signed-in users away from unauthorized role panels (`/dashboard/admin` visited by `student` -> `/dashboard/student`). Strict unauthenticated redirects activate when `ENFORCE_STRICT_DASHBOARD_AUTH=true`.
   - **API Authorization:** Every privileged route invokes `requireRole(req, [...])` on the server; client headers are never trusted for role elevation, and `SUPABASE_SERVICE_ROLE_KEY` stays strictly inside server modules.

## 2. AI & Intelligence Guardrails
- **Server-Only Keys:** External LLM calls (`OpenAI` or `Gemini`) execute inside `src/lib/server/intelligence.ts` behind `POST /api/ai/mentor` with hourly rate limits and Zod output parsing.
- **No Unbacked Claims:** When no API key is configured, `deterministic_fallback` responds honestly without pretending an LLM ran, and AI outputs never generate verified scores, certificates, or endorsements.
- **Anti-Quiz-Only Readiness Gate:** Passing quizzes alone caps the Industry Readiness Index at `58%` until at least one practical project artifact has verified review evidence.

## 3. Known Incomplete Items / Production Cutover Checklist
1. **Live Supabase Project Credentials:** Local repository uses `local_file_store` and demo fallback (`frontend/.ce-data/`) because `.env.local` has no live Supabase project keys attached yet; live Supabase PostgreSQL/Auth/Storage verification remains to be executed once Supabase project credentials are supplied in `.env.local`.
2. **Production SMTP / OAuth:** Email verification and password reset delivery require configuring Supabase Auth SMTP/redirect URLs (`<APP_URL>/auth/callback`) in the Supabase dashboard.
3. **Distributed Rate Limiter:** `src/lib/server/rate-limit.ts` uses an in-memory per-instance window suitable for single-instance/demo pilots; swap to Redis / Upstash for multi-region Vercel scaling.
4. **Optional Python FastAPI Service (`backend/`):** Earlier `backend/` Python FastAPI specs were superseded by Next.js 16 App Router Server APIs in Stage 3; keep `backend/` removed or wired only if a separate Python microservice is deployed later.
