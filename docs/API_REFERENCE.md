# Career Ecosystem — Complete Server API Reference (Stage 8)

All endpoints run via Next.js 16 App Router route handlers under `frontend/src/app/api/**`, return `Cache-Control: no-store`, validate inputs with Zod (`src/lib/server/validation.ts`), and emit Vercel `metric()` telemetry where applicable.

| Method & Path | Auth & Allowed Roles | Purpose |
|---|---|---|
| `GET /api/health` | Public | Returns `ok`, `database_mode`, `storage_buckets`, `ai_provider`, `pilot_policy`, and catalog counts. |
| `POST /api/auth/register` | Public (rate-limited) | Registers `student`, `company`, or `college` (`18+` & consent enforced; `admin` blocked with `403`). |
| `POST /api/auth/login` | Public (rate-limited) | Signs in via Supabase Auth or `scrypt`, sets `HttpOnly` cookie, records login event; blocks seeded demo users outside `VERCEL_ENV=preview`. |
| `POST /api/auth/logout` | Any | Clears server and demo cookies and signs out Supabase session. |
| `GET /api/auth/me` | Authenticated | Returns active sanitized user and role-scoped profile. |
| `POST /api/auth/reset-password` | Public (rate-limited) | Dispatches reset token/email or completes reset when token supplied. |
| `POST /api/auth/verify-email` | Authenticated | Resends Supabase email verification or marks local account verified. |
| `GET, PATCH /api/profiles` | Authenticated | Reads/updates role profile (with safe URL validation) and returns 6-axis Industry Readiness Breakdown for students. |
| `GET, POST, DELETE /api/skills` | `student` write / Public catalog | Manages student skill inventory; blocks deleting verified skills. |
| `GET, POST, PATCH /api/opportunities` | `company`, `admin` write | Publishes roles (`Featured`/`Sponsored` sorted first), supports `?page=&limit=` pagination (`max 100`). |
| `GET, POST, PATCH /api/problems` | `company` publish / `student` submit | Publishes Problem Exchange briefs, enforces duplicate-proposal `409`, notifies company owner. |
| `GET, POST, PATCH /api/applications` | `student`, `company`, `college`, `admin` | Server-computed Skill Gap Match %, duplicate guard, pagination, notifies company on apply & student on stage updates. |
| `GET, POST /api/projects` | `company`, `college`, `admin` verify | Issues verified rubric reviews onto student passports, updates readiness, notifies student & logs audit trail. |
| `GET, POST, PATCH /api/teams` | Authenticated | Squad formation, complementary teammate suggestions, task milestones, and peer rubric feedback. |
| `GET, POST /api/assessments` | `company`, `admin` create / `student` take | Strips `correct_index` answer keys for students and unauthenticated requests. |
| `POST /api/assessments/submit` | `student` | Grades quiz server-side, returns updated `student`, `result`, and `readiness` (capped without project proof). |
| `GET /api/passport/[slug]` | Public / Authorized | Returns privacy-filtered Work Proof Passport including certificates and squad contributions (`403` if private). |
| `PATCH, POST /api/passport` | `student` | Updates privacy settings/artifact visibility and attaches project evidence. |
| `GET, POST /api/company/talent` | `company`, `college`, `admin` (`POST`: `company`) | Unbiased talent matching (`?page=&limit=`) and company verification packet submission. |
| `GET, POST /api/college` | `college`, `admin` (`POST`: `college`) | Cohort data, `?format=csv` export, duplicate-guarded `add_department` (`409`), `endorse_student` (notifies student), and `submit_verification`. |
| `GET, PATCH /api/admin` | `admin` only (`403` others) | User management, verification decisions (syncs `users.verification_status` & notifies org owner), opportunity moderation, and audit logs. |
| `GET, PATCH /api/notifications` | Authenticated | Lists and marks read notifications for the signed-in user. |
| `POST /api/storage/upload` | Authenticated (bucket-scoped) | Validates extension, MIME, and byte limits (`5 MB` images / `10 MB` docs) across 5 buckets. |
| `POST /api/ai/mentor` | Authenticated (plan-scoped hourly quota) | Server-side AI Career Mentor (`25/hr` Free, `60/hr` Premium) separating verified facts from AI/fallback advice. |
| `GET /api/billing/plans` | Public | Returns active configurable `pricing_plans`, `billing_addons`, GST rate, and provider mode. |
| `GET /api/billing/me` | Authenticated | Returns caller's subscription, plan limits, orders, invoices, and refunds. |
| `POST /api/billing/orders` | `student`, `company`, `college` | Creates server-priced INR + GST order (audience & idempotency enforced). |
| `POST /api/billing/verify` | Owner / `admin` | Verifies HMAC-SHA256 signature, activates idempotently, issues GST invoice. |
| `POST /api/billing/fail` | Owner / `admin` | Records failed payment attempts cleanly. |
| `POST /api/billing/cancel` | Owner / `admin` | Schedules period-end or immediate cancellation. |
| `POST /api/billing/renew` | Owner / `admin` | Sandbox recurring renewal success or `past_due` failure simulation. |
| `POST /api/billing/refund` | `admin` only (`403` others) | Records refund, marks order/invoice `refunded`, logs audit trail. |
| `POST /api/billing/webhooks/razorpay` | Raw HMAC signature | Validates `x-razorpay-signature`, deduplicates `x-razorpay-event-id`, processes capture/failure/refund/cancel. |
| `GET /api/billing/invoices/[id]` | Owner / `admin` (`403` others) | Returns invoice JSON or HTML-escaped printable receipt (`?format=html`, `default-src 'none'` CSP). |
| `GET /api/admin/revenue` | `admin` only (`403` others) | Real DB-computed live vs sandbox revenue, MRR, failures, refunds, growth, and webhook log. |
| `PATCH /api/admin/pricing` | `admin` only (`403` others) | Updates configurable `pricing_plans` entries live and logs audit trail. |
| `POST /api/public/contact` | Public (rate-limited) | Persists contact/support enquiries into `partnership_enquiries`. |
| `POST /api/public/partnerships` | Public (rate-limited) | Persists college/startup/company/mentor/sponsor/demo requests (consent required). |
| `GET, PATCH /api/admin/partnerships` | `admin` only (`403` others) | Filterable partnership CRM pipeline and stage/owner/notes updates. |
| `GET /api/admin/growth` | `admin` only (`403` others) | Live DB-computed growth analytics across 11 explicitly defined KPIs. |
