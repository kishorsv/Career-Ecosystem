# Career-Ecosystem
Career Ecosystem is an all-in-one platform connecting students, colleges, and companies through skill development, real-world projects, internships, and career opportunities.

**Tagline:** *Build Skills. Prove Your Work. Shape Your Career.*

## Architecture & Stages Implemented

- **Stage 1 — Public Website:** Home, About, How It Works, Features, For Students, For Companies, For Colleges, Pricing, Contact, Privacy, Terms, Login, and Register (`frontend/src/app/(public)/`).
- **Stage 2 — Four Role Dashboards:** Dedicated responsive workspaces for Students (`/dashboard/student`), Companies (`/dashboard/company`), Colleges (`/dashboard/college`), and Admins (`/dashboard/admin`), plus public/scoped Work Proof Passport (`/passport?slug=<handle>`).
- **Stage 3 — Backend, Auth, RLS, Storage & APIs:**
  - Next.js 16 App Router Server API handlers (`frontend/src/app/api/**`) + Node.js boundary proxy (`frontend/src/proxy.ts`) + `/auth/callback`.
  - Dual persistence: Supabase PostgreSQL / Auth / Storage when `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are configured; persistent local development store (`frontend/.ce-data/server-db.json` & `frontend/.ce-uploads/`) when running without cloud keys.
  - SQL migrations & RLS policies: `database/migrations/001_initial_schema.sql`, `database/migrations/002_rls_and_storage.sql`, `database/migrations/003_seed_data.sql`.
  - Registration blocks self-assigned `admin` roles (`403`) and enforces `18+` pilot verification & consent.
- **Stage 4 — Career Intelligence & Innovation:**
  - **AI Career Mentor** (`/api/ai/mentor`, UI in `CareerIntelligencePanels.tsx`): server-side LLM integration (OpenAI/Gemini with hourly quota + `deterministic_fallback`) that strictly separates verified passport facts from AI-generated recommendations.
  - **Industry Readiness Tracker:** 6 weighted dimensions (`Technical Skills`, `Practical Project Experience`, `Problem-Solving Evidence`, `Team Collaboration`, `Communication & Clarity`, `Professional Portfolio`) with an explicit cap preventing quiz-only profiles from being labelled job-ready without verified project evidence.
  - **Skill Gap Intelligence, Real-World Problem Exchange, Project Collaboration Hub (peer rubric feedback + complementary teammate recommendations), and Unbiased Company Talent Discovery.**
- **Stage 5 — Monetisation, Pricing & Razorpay Billing:**
  - Database-driven configurable pricing catalog (`database/migrations/004_monetisation.sql`) covering **Student** (`Free`, `Premium`), **Company** (`Starter`, `Growth`, `Enterprise`), and **College** (`Campus`, `Institution Pro`, `Institution Enterprise`) plans plus paid company/college add-ons (`Featured` / `Sponsored` badges).
  - Server-side Razorpay integration with GST calculation, timing-safe HMAC-SHA256 payment & webhook signature verification, idempotency deduplication, failure/cancel/renewal/refund workflows, printable invoices, role Billing dashboards (`/dashboard/{student,company,college}` -> `Billing & Plans`), and Admin Revenue & Pricing Console (`/dashboard/admin` -> `Revenue & Pricing`).
  - Runs safely in `razorpay_sandbox_local` mode (`LIVE_PAYMENTS_ENABLED=false`) until merchant keys and legal review are completed.
- **Stage 7 — Startup Launch, Partnerships CRM & Growth Analytics:**
  - Mysuru & Bengaluru focused launch pages (`/demo`, `/partnerships`, updated `/for-colleges`, `/for-companies`, `/contact`) backed by `POST /api/public/contact` and `POST /api/public/partnerships` (`database/migrations/005_partnerships_and_growth.sql`).
  - Admin **Partnerships CRM** (`GET/PATCH /api/admin/partnerships`) and live DB-computed **Growth Analytics** (`GET /api/admin/growth` tracking all 11 defined KPIs without fabricated numbers).

## Local Setup & Verification

```bash
cd frontend
cp .env.example .env.local
# For local testing with seeded demo logins, add VERCEL_ENV=preview and a local SESSION_COOKIE_SECRET in .env.local
npm install
npm test        # Vitest suites (backend, billing, security)
npm run lint    # TypeScript (tsc --noEmit) + ESLint
npm run build   # Next.js 16 production build
npm run start   # Serve SSR app & API routes on http://localhost:3000
```

## Demo Accounts (Local Development Mode)

All sample seed accounts are clearly marked as demo data and accept password `PilotDemo#2026`:
- **Student:** `aarav.mehta@campus.edu.in`
- **Company:** `hiring@aravindmobility.in`
- **College:** `placement@nittrichy-pilot.edu.in`
- **Admin:** `ops@careerecosystem.in`

## Documentation

- [Database Setup & Migrations](docs/DATABASE_SETUP.md)
- [Server API Reference](docs/API_REFERENCE.md)
- [Authentication, Security & Incomplete Items](docs/AUTHENTICATION_AND_SECURITY.md)
- [Monetisation, Pricing & Razorpay Billing Guide](docs/MONETISATION_AND_BILLING.md)
- [Production Readiness Audit & Deployment Guide](docs/PRODUCTION_DEPLOYMENT_AND_AUDIT.md)
- [Startup Launch Strategy & 90-Day Roadmap](docs/STARTUP_LAUNCH_STRATEGY.md)
- [Final System Integration Report (Stage 8)](docs/FINAL_SYSTEM_REPORT.md)
- [Stage 9 Launch Package — Brand Guidelines](docs/launch/BRAND_GUIDELINES.md)
- [Stage 9 Launch Package — Legal Drafts for Review](docs/launch/LEGAL_DRAFTS_FOR_REVIEW.md)
- [Stage 9 Launch Package — Onboarding & Ops SOPs](docs/launch/ONBOARDING_AND_OPERATIONS.md)
- [Stage 9 Launch Package — Marketing & Demo Kit](docs/launch/MARKETING_AND_LAUNCH_KIT.md)
- [Stage 9 Launch Readiness Checklist](docs/launch/STAGE9_LAUNCH_READINESS_CHECKLIST.md)

