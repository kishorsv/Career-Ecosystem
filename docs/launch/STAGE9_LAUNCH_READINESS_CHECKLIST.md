# Stage 9 — Career Ecosystem Launch Readiness Checklist

> **Current Verdict:** **NOT YET OFFICIALLY LAUNCHED.** The software, automated tests, documentation, legal drafts, onboarding guides, and launch kit are prepared. Official public launch requires completing every **Open Blocker** below and verifying the live production URL.

## Readiness Matrix

| Area | Status | Evidence / Open Blockers |
|---|---|---|
| **Product Readiness** | Ready for Pilot | Public site (`/`–`/pilot`), 4 role dashboards (`Student 15`, `Company 11`, `College 12`, `Admin 12`), Work Proof Passport, AI Career Mentor, Problem Exchange, Billing UI, Partnerships CRM, and Growth Analytics built and E2E verified locally. |
| **Technical Readiness** | Pending Cloud Cutover | Build/lint/tests green on Next.js 16 + Turbopack (`vercel.json` ready). **Open:** Connect Vercel to live Supabase (`ap-south-1`), run SQL migrations `001`–`005`, attach custom HTTPS domain, configure Upstash Redis rate limiter & Vercel Log Drain/Sentry. |
| **Security Readiness** | Code Hardened / Cloud Open | Invoice HTML XSS escaped + `default-src 'none'` CSP, safe URL validation, fail-closed `SESSION_COOKIE_SECRET`, demo lock outside `VERCEL_ENV=preview`, CSP/HSTS/security headers, `CLIENT_SECRET_LEAKS: 0`. **Open:** Verify live Supabase RLS policies and rotate production secrets in Vercel Environment Variables. |
| **Legal Review Status** | Drafts Prepared — **Blocker** | Working outlines drafted in [LEGAL_DRAFTS_FOR_REVIEW.md](LEGAL_DRAFTS_FOR_REVIEW.md). **Open:** Entity incorporation details, Grievance Officer contact, and qualified Indian counsel + CA review covering DPDP Act 2023, IT Rules, Consumer Protection Rules, GST/SAC, and RBI e-mandates. |
| **Payment Readiness** | Sandbox Verified — **Blocker for Paid** | Razorpay HMAC verification, GST math, webhook dedupe, refunds, and invoices verified in `billing.test.ts` (`LIVE_PAYMENTS_ENABLED=false`). **Open:** Merchant KYC, `rzp_test_`/`rzp_live_` keys, live webhook registration, GSTIN on invoices, and legal approval before turning `LIVE_PAYMENTS_ENABLED=true`. |
| **Customer Support Readiness** | Workflow Ready / Inbox Open | `/contact`, `/pilot`, and CRM triage SLA defined in [ONBOARDING_AND_OPERATIONS.md](ONBOARDING_AND_OPERATIONS.md). **Open:** Provision real monitored `support@`, `privacy@`, and `security@` mailboxes and configure SMTP sender. |
| **Marketing Readiness** | Drafts Ready | Brand guidelines, demo script, deck outlines, LinkedIn plan, and FAQ drafted in [MARKETING_AND_LAUNCH_KIT.md](MARKETING_AND_LAUNCH_KIT.md); real screenshot captured (`platform-overview.png`); OG `metadataBase` reads `NEXT_PUBLIC_APP_URL`. **Open:** Record live walkthrough video and collect written partner permissions before adding any logos/case studies. |
| **Partnership Readiness** | System Ready / Outreach Open | `/demo`, `/partnerships`, `/for-colleges`, `/for-companies`, `/pilot`, and Admin `Partnerships CRM` working end-to-end. **Open:** Complete Days 1–30 Mysuru & Bengaluru interviews and confirm first 1–2 colleges + 5–8 startups. |
| **Pilot Readiness** | Ready After Cloud Cutover | Controlled Mysuru–Bengaluru onboarding guides and feedback form live. **Open:** Cut over to live Supabase + SMTP so pilot accounts receive real verification emails and persist to PostgreSQL. |

## First 90-Day Operating Plan (Post-Cloud Cutover)
- **Weeks 1–4 (Validation):** Complete student, TPO, and startup interviews; validate Work Proof Passport usability; finalize legal entity, support email, and Supabase/Vercel production deployment.
- **Weeks 5–8 (Controlled Pilot):** Onboard 1–2 Mysuru/Bengaluru departments (50–150 consenting `18+` students) + 5–8 startups publishing 1 brief each; review completion rates and turnaround weekly via Admin `Growth Analytics`.
- **Weeks 9–12 (Public Launch Prep):** Record demos, publish permissioned case studies only, verify Razorpay test-mode end-to-end with CA/legal sign-off, review retention before expanding beyond Mysuru & Bengaluru.

## Owner Pre-Launch Sign-Off Checklist
- [ ] Remote Supabase project created (`ap-south-1`) & migrations `001`–`005` applied.
- [ ] Live Vercel deployment connected (`frontend/` root), custom domain + HTTPS active, `NEXT_PUBLIC_APP_URL` set.
- [ ] Strong `SESSION_COOKIE_SECRET` (64 hex chars) & `ENFORCE_STRICT_DASHBOARD_AUTH=true` configured.
- [ ] Production SMTP working (test registration email verification + password reset).
- [ ] Legal counsel & CA signed off on Terms, Privacy, Refund, Agreements, GSTIN, and DPDP notices.
- [ ] Monitored `support@` / `privacy@` / `security@` email addresses active and displayed publicly.
- [ ] Backup schedule (`pg_dump` + Supabase PITR) and staging restore tested.
- [ ] Live Razorpay test keys verified before enabling `LIVE_PAYMENTS_ENABLED=true`.
