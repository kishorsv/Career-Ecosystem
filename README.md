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

## Local Setup & Verification

```bash
cd frontend
cp .env.example .env.local
npm install
npm test        # Vitest backend API, RBAC, upload, and intelligence suite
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

