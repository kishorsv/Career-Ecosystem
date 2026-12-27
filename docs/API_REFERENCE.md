# Career Ecosystem — Server API Reference

All endpoints run via Next.js App Router route handlers under `frontend/src/app/api/**` and validate payloads using Zod (`src/lib/server/validation.ts`).

| Method & Path | Auth & Allowed Roles | Purpose |
|---|---|---|
| `GET /api/health` | Public | Returns database mode (`supabase_postgresql` or `local_file_store`), Storage bucket list, AI provider state, and minimum age policy (`18+`). |
| `POST /api/auth/register` | Public (rate-limited) | Registers `student`, `company`, or `college` accounts with mandatory `is_adult_verified` & `consent_accepted`. Rejects `admin` self-registration with `403`. |
| `POST /api/auth/login` | Public (rate-limited) | Verifies credentials via Supabase Auth or scrypt hash, sets signed `HttpOnly` cookie, and returns bearer session token + role. |
| `POST /api/auth/logout` | Any | Signs out Supabase SSR session and clears server/demo cookies. |
| `GET /api/auth/me` | Authenticated | Returns active user record and role-scoped profile. |
| `POST /api/auth/reset-password` | Public (rate-limited) | Issues Supabase recovery email or local reset token; completes reset when token supplied. |
| `POST /api/auth/verify-email` | Authenticated | Resends Supabase signup verification or marks local email verified. |
| `GET, PATCH /api/profiles` | Authenticated | Reads/updates role profile; computes 6-axis Industry Readiness Breakdown for students. |
| `GET, POST, DELETE /api/skills` | `student` write / Public catalog | Manages student skill inventory; blocks direct deletion of verified skills. |
| `GET, POST, PATCH /api/opportunities` | `company`, `admin` write | Publishes internships/jobs (`PATCH` checks company ownership). |
| `GET, POST, PATCH /api/problems` | `company` publish / `student` submit | Real-World Problem Exchange brief creation and solution proposal submission. |
| `GET, POST, PATCH /api/applications` | `student`, `company`, `college`, `admin` | Applies with server-computed Skill Gap Match %, enforces duplicate check, advances pipeline & interview slots. |
| `GET, POST /api/projects` | `company`, `college`, `admin` verify | Issues verified project rubric reviews (`1.0–5.0`) onto student passports with audit logs. |
| `GET, POST, PATCH /api/teams` | Authenticated | Lists teams & complementary teammate recommendations; supports squad join, milestones, and structured peer feedback. |
| `GET, POST /api/assessments` | `company`, `admin` create / `student` take | Strips `correct_index` answer keys for non-admin/non-company requests. |
| `POST /api/assessments/submit` | `student` | Grades MCQ quiz server-side, updates benchmark skill score, enforces non-quiz readiness cap. |
| `GET /api/passport/[slug]` | Public / Authorized | Returns privacy-filtered Work Proof Passport (`403` if private to public viewer; strips hidden email/CGPA/artifacts). |
| `PATCH, POST /api/passport` | `student` | Toggles Work Proof Passport visibility controls and attaches work evidence. |
| `GET /api/company/talent` | `company`, `college`, `admin` | Returns unbiased candidate matches ranked on verified artifacts, skills, and student interests. |
| `GET, POST /api/college` | `college`, `admin` | Returns cohort/department/faculty data, CSV placement export (`?format=csv`), and issues institutional endorsements. |
| `GET, PATCH /api/admin` | `admin` only (`403` others) | User activation, verification decisions, content moderation, and immutable audit logs. |
| `POST /api/storage/upload` | Authenticated (bucket-scoped) | Validates extension, MIME type, and file byte limits (5 MB images / 10 MB docs) across 5 buckets. |
| `POST /api/ai/mentor` | Authenticated (hourly quota) | Server-side AI Career Mentor separating verified passport facts from clearly labelled AI/fallback guidance. |
