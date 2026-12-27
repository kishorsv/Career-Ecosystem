# Career Ecosystem — Database Setup & Migration Guide

## 1. Environment Variables
Copy `frontend/.env.example` to `frontend/.env.local` and configure:
- **Public browser variables:**
  - `NEXT_PUBLIC_APP_URL` — Public site URL (`http://localhost:3000` locally, or your deployed Vercel domain)
  - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anonymous public key
- **Server-only secrets (NEVER prefix with `NEXT_PUBLIC_`):**
  - `SUPABASE_SERVICE_ROLE_KEY` — Service role key used strictly in server API routes (`src/lib/server/supabase.ts`)
  - `SESSION_COOKIE_SECRET` — Strong 64-character random hex secret for HMAC session signing
  - `AI_PROVIDER` / `AI_API_KEY` — Optional OpenAI or Gemini server-side key for Career Mentor (`deterministic_fallback` if omitted)

## 2. Applying PostgreSQL Migrations & RLS
Run the SQL migrations in exact order inside your Supabase SQL Editor or via `psql "$DATABASE_URL"`:

1. `database/migrations/001_initial_schema.sql` — Creates all 21 core tables (`users`, `student_profiles`, `company_profiles`, `college_profiles`, `departments`, `skills`, `student_skills`, `opportunities`, `problem_statements`, `projects`, `applications`, `assessments`, `assessment_results`, `teams`, `team_members`, `work_evidence`, `endorsements`, `notifications`, `subscriptions`, `organisation_verifications`, `audit_logs`) plus supporting `faculty_members`, `college_partnerships`, `certificates`, and `moderation_reports`, indexes, foreign keys, and `updated_at` triggers.
2. `database/migrations/002_rls_and_storage.sql` — Enables Row-Level Security across every table, creates role-escalation guard trigger (`prevent_role_escalation`), defines scoped access policies, and provisions the 5 Storage buckets (`profile-images`, `project-documents`, `certificates`, `portfolio-attachments`, `verification-documents`) with MIME/size restrictions and prefix-ownership rules.
3. `database/seed.sql` / `database/migrations/003_seed_data.sql` — Seeds baseline skills catalog.

## 3. Local Development Persistence Fallback
When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset locally, server API routes automatically persist into `frontend/.ce-data/server-db.json` and store validated file uploads under `frontend/.ce-uploads/`. Query `/api/health` to confirm `database_mode` (`supabase_postgresql` vs `local_file_store`).
