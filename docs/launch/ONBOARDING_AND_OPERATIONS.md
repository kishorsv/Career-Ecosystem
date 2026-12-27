# Career Ecosystem — Onboarding Guides & Business Operations SOPs

## Part A: Customer Onboarding Guides

### 1. Student Onboarding (18+ Free Core)
1. **Register (`/register?role=student`):** Enter name, email, strong password (`≥8` chars), confirm `18+` age attestation, and accept privacy consent.
2. **Email Verification:** Complete verification via Supabase `/auth/callback` (once SMTP is live).
3. **Complete Profile (`/dashboard/student` → Personal Profile):** Add headline, bio, college/department, graduation year, and verified `https://` GitHub/LinkedIn links.
4. **Select Skills & Interests:** Add core skills in `Skills & Assessments` and career interests for transparent matching and AI Career Mentor context.
5. **First Project Recommendation:** Open `AI Career Mentor` or `Problem Statements` to select one 2–4 week scoped deliverable.
6. **Build Work Proof Passport:** Upload artifact PDF/summary (max `10 MB`) and configure per-artifact visibility (`public` / `employers_and_colleges` / `private`) plus email/CGPA privacy switches.

### 2. Company Onboarding (Startups & SMBs)
1. **Register (`/register?role=company`):** Provide corporate email and organisation name.
2. **Organisation Verification:** Upload incorporation/GST verification document inside `Organisation Profile` (`POST /api/company/talent` `submit_verification`). Admin reviews and activates the `Verified Org` badge.
3. **Company Profile:** Add industry, city (e.g. Mysuru / Bengaluru), website, size band, and concise engineering/team description.
4. **Publish First Opportunity / Challenge:** Create 1 internship/role or 1 scoped Problem Exchange brief (2–4 weeks, clear rubric). Optional Featured/Sponsored boost clearly labelled to students.
5. **Discover & Review Candidates:** Search by verified project artifacts and skills (no demographic filtering), move applications across stages, schedule interviews, and issue signed rubric reviews.

### 3. College Onboarding (Placement Offices)
1. **Register (`/register?role=college`):** Register using official institution email.
2. **Institution Verification:** Submit AISHE/authority code (`POST /api/college` `submit_verification`). Admin approves status.
3. **Department Setup:** Add UG/PG departments (`Departments` tab; duplicate codes blocked cleanly with `409`).
4. **Student Cohort Onboarding:** Invite one consenting `18+` pilot department cohort via `/pilot` or `/register?role=student`.
5. **Placement & Endorsement Setup:** Verify capstones with `Faculty Endorsements`, review company partnership requests, and download RFC 4180 CSV placement reports (`GET /api/college?format=csv`).

---

## Part B: Business Operations SOPs (8 Core Workflows)

| Workflow | Trigger / Channel | Target SLA | Action Steps & Record System |
|---|---|---|---|
| **1. Customer Support** | `/contact`, support email | 1 business day (pilot) | Log in `Partnerships CRM` (`enquiry_type = contact`), assign owner, resolve, add resolution note. |
| **2. Account Verification** | `Verification Queue` | 2 business days | Inspect domain DNS/email match + uploaded document (`verification-documents` bucket), set `verified`/`under_review`/`rejected` with reason in `/dashboard/admin` → auto-notifies org owner & writes `audit_logs`. |
| **3. Content Moderation** | `Content Moderation` / flagged reports | 24 hours (high severity) / 3 days | Inspect opportunity/project/review, pause/flag if spam or misleading, record resolution note & immutable audit entry. |
| **4. Dispute Handling** | Email / support escalation (unfair review, IP claim) | 3 business days | Freeze contested artifact/listing if credible risk, gather statements from student + reviewer, document decision in audit log, restore or remove with written notice. |
| **5. Refund Requests** | Support email / Admin `Revenue & Pricing` | 3–5 business days decision | Verify order ID & eligibility per Refund Policy, issue refund via `POST /api/billing/refund` (admin only), confirm status `refunded` on invoice & `refund_records`. |
| **6. Security Incident Reporting** | `[security email]` / log alerts (`payment_signature_invalid`, `webhook_signature_invalid`) | Acknowledge 4 hrs; triage 24 hrs | Rotate compromised secrets immediately, revoke affected sessions, preserve audit/server logs, assess DPDP breach-notification obligation with legal counsel. |
| **7. Data Deletion Requests** | `[privacy email]` | Verify 3 days; complete ≤30 days | Authenticate requester, delete/anonymise profile + uploaded storage objects, retain legally required tax invoices/audit hashes only, confirm completion by email. |
| **8. Partner Relationship Management** | `/demo`, `/partnerships`, `/for-colleges`, `/for-companies`, `/pilot` | First reply 1–2 business days | Manage in `/dashboard/admin` → `Partnerships CRM` (`new` → `contacted` → `discovery_call` → `pilot_proposed` → `active_partner` / `declined`); record permission explicitly before using any logo or case study. |
