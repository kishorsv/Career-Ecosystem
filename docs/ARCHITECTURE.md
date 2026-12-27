# Career Ecosystem — Unified Platform Architecture (Stage 8)

> **Tagline:** *Build Skills. Prove Your Work. Shape Your Career.*

## 1. High-Level Architecture

Career Ecosystem is a unified Next.js 16 App Router platform combining public marketing pages, four role-scoped SaaS dashboards, server-side REST API handlers, Supabase PostgreSQL / Auth / Storage integration (with a local persistent dev adapter when cloud keys are unset), Razorpay India-ready billing, AI Career Intelligence, and a Partnership CRM + Growth Analytics suite.

```
[ Browser / Responsive Web (1440px–390px) ]
        │
        ├── Public Website (/, /about, /how-it-works, /features, /for-students,
        │   /for-companies, /for-colleges, /demo, /partnerships, /pricing,
        │   /contact, /login, /register, /privacy, /terms, /passport)
        │
        ├── Next.js 16 Boundary Proxy (frontend/src/proxy.ts)
        │   └── Verifies signed HttpOnly ce_server_session cookie & redirects cross-role /dashboard/* access
        │
        ├── Role-Based Workspaces
        │   ├── /dashboard/student (15 tabs)
        │   ├── /dashboard/company (11 tabs)
        │   ├── /dashboard/college (12 tabs)
        │   └── /dashboard/admin   (12 tabs)
        │
        └── Server API Route Handlers (frontend/src/app/api/** — 35 routes)
            ├── Auth, Profiles, Skills, Assessments, Notifications
            ├── Opportunities, Problem Exchange, Projects, Teams, Applications, Passport
            ├── AI Career Mentor (/api/ai/mentor — server-side LLM + deterministic_fallback)
            ├── Storage Upload (/api/storage/upload — MIME/extension/size checks, 5 buckets)
            ├── Billing & Razorpay (/api/billing/*, HMAC-SHA256 verification & webhook deduplication)
            ├── Public Inbound (/api/public/contact, /api/public/partnerships)
            └── Admin Governance, Revenue, Pricing, Partnerships CRM & Growth Analytics
                    │
        ┌───────────┴───────────────────────────────┐
        ▼                                           ▼
[ Supabase PostgreSQL + Auth + Storage ]    [ Local Dev Adapter (no cloud keys) ]
[ Migrations 001..005 + RLS policies   ]    [ .ce-data/server-db.json & .ce-uploads/ ]
```

## 2. Core Platform Modules

1. **Work Proof Passport:** Verified projects, assessments, company reviews, college endorsements, certificates, and team contributions with per-artifact privacy controls (`public` | `employers_and_colleges` | `private`).
2. **AI Career Intelligence:** Server-side Career Mentor (`OpenAI` / `Gemini` or honest `deterministic_fallback`) strictly separating verified passport facts from AI recommendations; 6-axis Industry Readiness Tracker capping quiz-only profiles at `58%` without verified project proof.
3. **Skill Gap Intelligence & Roadmaps:** Server-side matching between verified student skills and role requirements with ordered milestones.
4. **Real-World Problem Exchange & Project Collaboration:** Scoped company briefs, duplicate-guarded proposals, team formation, milestone tasks, and structured peer rubric feedback.
5. **Cross-Module Notifications:** Server-generated alerts on application submission (student & company), stage updates (student), Problem Exchange proposals (company), verified reviews (student), college endorsements (student), verification approvals (company/college), payments/refunds, and new partnership leads (admin).
6. **Monetisation & Billing (Stage 5):** Database-configurable pricing across Student, Company, and College tiers, transparent `Featured` / `Sponsored` labels, GST calculation, Razorpay HMAC checkout & webhook deduplication, invoices, cancellations, renewals, and refunds (`LIVE_PAYMENTS_ENABLED=false` by default).
7. **Startup Launch CRM & Growth Analytics (Stage 7):** Inbound Mysuru–Bengaluru pilot forms, Admin CRM stages, and 11 database-backed KPIs with explicit formula definitions.
8. **Security & Observability (Stage 6):** CSP & security headers (`frontend/next.config.ts`), HTML escaping (`security.ts`), URL scheme checks, fail-closed `SESSION_COOKIE_SECRET` in production, demo account lock outside `VERCEL_ENV=preview`, secret-redacting JSON logger (`logger.ts`), Vercel custom `metric()` telemetry, and bounded pagination/rate-limit pruning.

> **Note on `backend/`:** An early Python FastAPI scaffold exists under `backend/` from project initialization and is **not** wired into the unified Next.js App Router deployment.
