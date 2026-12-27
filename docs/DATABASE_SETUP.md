# Career Ecosystem — Database Setup & Migration Guide (Stage 8)

## 1. Environment Variables
Copy `frontend/.env.example` to `frontend/.env.local` and configure:
- **Public browser variables:**
  - `NEXT_PUBLIC_APP_URL` — Public site URL (`http://localhost:3000` locally, or your HTTPS custom domain)
  - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anonymous public key
- **Server-only secrets (NEVER prefix with `NEXT_PUBLIC_`):**
  - `SUPABASE_SERVICE_ROLE_KEY` — Service role key used strictly in server routes (`src/lib/server/supabase.ts`)
  - `SESSION_COOKIE_SECRET` — Strong 64-character random hex secret (`openssl rand -hex 32`); production fails closed if missing
  - `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` — Optional OpenAI or Gemini server-side key (`deterministic_fallback` if omitted)
  - `RAZORPAY_MODE` / `LIVE_PAYMENTS_ENABLED` / `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` / `GST_RATE_PCT` — Billing configuration (`sandbox_local` & `LIVE_PAYMENTS_ENABLED=false` by default)
  - `VERCEL_ENV=preview` — Set locally only if testing seeded demo sign-in credentials; Vercel production automatically disables seeded demo logins.

## 2. Applying PostgreSQL Migrations & RLS (In Order)
Run all 5 SQL migrations in Supabase SQL Editor or via `psql "$DATABASE_URL"`:

1. `database/migrations/001_initial_schema.sql` — Creates 21 core tables (`users`, `student_profiles`, `company_profiles`, `college_profiles`, `departments`, `skills`, `student_skills`, `opportunities`, `problem_statements`, `projects`, `applications`, `assessments`, `assessment_results`, `teams`, `team_members`, `work_evidence`, `endorsements`, `notifications`, `subscriptions`, `organisation_verifications`, `audit_logs`) plus `faculty_members`, `college_partnerships`, `certificates`, and `moderation_reports`.
2. `database/migrations/002_rls_and_storage.sql` — Enables RLS across all tables, adds `prevent_role_escalation()`, scoped policies, and 5 Storage buckets (`profile-images`, `project-documents`, `certificates`, `portfolio-attachments`, `verification-documents`).
3. `database/migrations/003_seed_data.sql` — Seeds baseline skills catalog.
4. `database/migrations/004_monetisation.sql` — Extends `opportunities` (`is_featured`, `is_sponsored`, `sponsorship_label`, `listing_fee_inr`, `boost_expires_at`) and creates `pricing_plans`, `billing_addons`, `billing_subscriptions`, `payment_orders`, `payment_webhook_events`, `invoices`, and `refund_records` with RLS and default INR plans.
5. `database/migrations/005_partnerships_and_growth.sql` — Creates `partnership_enquiries` CRM table and `user_activity_events` retention table with RLS.

## 3. Local Development Persistence Fallback
When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset locally, server API routes persist into `frontend/.ce-data/server-db.json` and store validated uploads under `frontend/.ce-uploads/`. Query `GET /api/health` to confirm `database_mode` (`supabase_postgresql` vs `local_file_store`).

## 4. Backups & Recovery
- Enable Supabase Automated Daily Backups / Point-in-Time Recovery (PITR) in production.
- Schedule encrypted off-site `pg_dump --format=custom "$DATABASE_URL"` exports and test staging restores quarterly.
