# Stage 7 — Career Ecosystem Startup Launch Strategy & Readiness Report

> **Product:** Career Ecosystem  
> **Tagline:** *Build Skills. Prove Your Work. Shape Your Career.*  
> **Initial Pilot Market:** Mysuru & Bengaluru, Karnataka, India (adults aged 18+)  
> **Expansion Path:** Karnataka → Pan-India campuses & tech hubs → Global remote-first hiring  
> **Note:** No fake traction counts, fabricated testimonials, or unverified revenue claims are used anywhere in this launch plan.

---

## 1. Launch Positioning & Differentiation

**Category:** Integrated career evidence and industry collaboration ecosystem connecting **Students (18+)**, **Companies**, and **Colleges**.

**Core Differentiator:**  
Students demonstrate practical ability through **real-world scoped projects, server-graded assessments, and verified reviews inside a student-owned Work Proof Passport**, rather than relying solely on self-written resumes and keyword matching.

**Why India First (Mysuru + Bengaluru):**
- **Bengaluru:** Dense ecosystem of early-stage startups, SMB product teams, developer communities, and engineering mentors seeking pre-vetted interns/builders without noisy resume screening.
- **Mysuru:** Strong engineering/science student density with lower recruitment outreach saturation than Tier-1 metros — ideal for high-touch placement office partnerships and hands-on feedback.

---

## 2. Target Customer Profiles (ICPs)

| Segment | Who Buys / Uses | Core Pain Point | Pilot Value Proposition |
|---|---|---|---|
| **Students (18+)** | 3rd/4th-year UG & PG CS/IT/Engineering learners | Resumes look identical; coursework rarely proves production execution | Free Work Proof Passport + real company briefs + transparent skill-gap roadmap |
| **Startups & SMBs (5–200 staff)** | Founders, CTOs, engineering leads in Mysuru/Bengaluru | High screening noise from 500+ generic resumes per intern role | Scoped 2–6 week Problem Exchange briefs where candidates ship real evidence before interviews |
| **Colleges & Placement Offices** | Training & Placement Officers (TPOs), HODs, faculty | Hard to measure practical readiness beyond CGPA & attendance | Department analytics, faculty endorsement stamps, and structured employer bridge |
| **Mentors & Project Sponsors** | Senior engineers, alumni, innovation labs | Want structured, time-boxed ways to mentor builders | Lightweight rubric evaluation and clearly labelled sponsored innovation challenges |

---

## 3. Competitor Comparison (Honest Matrix)

| Dimension | Resumes / LinkedIn | Standard Job Boards | Quiz / Course Platforms | Career Ecosystem |
|---|---|---|---|---|
| **Primary Proof** | Self-reported text | PDF resume + keywords | Video completions / MCQ certificates | Reviewed projects + repo links + assessments + endorsements |
| **Real Company Briefs** | Rare / informal | Listing only | Mostly toy assignments | Built-in **Real-World Problem Exchange** |
| **College Integration** | Unstructured alumni groups | None | B2C / basic license | Dedicated department, endorsement & CSV placement workspace |
| **Student Privacy Control** | Public / binary | Broad resume sharing | Platform-locked | Artifact-level visibility toggles (`public` / `employers_and_colleges` / `private`) |
| **Anti-Gaming Guardrail** | None | Keyword stuffing | Quiz-only badges | Readiness tracker caps quiz-only profiles at `58%` without project proof |

---

## 4. First 90-Day Launch Roadmap (Focused Learning Before Scaling)

### Days 1–30: Validation (Problem Discovery)
- Conduct **15–20 structured interviews with students** (Mysuru & Bengaluru campuses) on portfolio/internship friction.
- Conduct **5–8 interviews with college placement officers (TPOs)** on readiness visibility, MOU tracking, and employer feedback gaps.
- Conduct **8–10 interviews with startup CTOs/hiring leads** on intern screening pain and willingness to review 2–4 week problem briefs.
- Test clickable **Work Proof Passport** prototype (`/passport?slug=aarav-mehta`) with employers and gather structured feedback ("What would make you invite this candidate to an interview?").
- Fix top usability gaps discovered in real interviews before onboarding cohorts.

### Days 31–60: Focused Pilot (Small, High-Touch)
- Onboard **1–2 pilot departments/colleges** (target: 50–150 consenting 18+ students, not thousands).
- Invite **5–8 Mysuru/Bengaluru startups & SMBs** to publish **1 scoped Problem Exchange brief each**.
- Track **weekly active students, squad formation, project start → submission completion rate, and reviewer turnaround time**.
- Host **1 practical clinic/workshop** per campus helping students turn messy coursework into testable, reviewable repositories.
- Fix friction points in onboarding, project submission, and reviewer rubric UI.

### Days 61–90: Public Launch Preparation
- Publish finalised marketing site pages (`/`, `/demo`, `/partnerships`, `/for-colleges`, `/for-companies`, `/pricing`).
- Record **2–3 short product walkthrough videos** from actual workflows (no CGI hype).
- Publish **case studies ONLY with written participant permission and verified pilot metrics**.
- Establish support SLA (email response within 1 business day, bug triage workflow via admin console).
- Review retention, completion rates, and willingness-to-pay before enabling `LIVE_PAYMENTS_ENABLED=true`.

---

## 5. Growth Channels (Ethical, Zero Spam)
- **College partnerships:** Direct TPO/HOD pilots via `/for-colleges` & `/partnerships` (no cold blasts).
- **Student developer communities:** Campus coding clubs, GDG/FOSS groups, and peer study circles.
- **Startup communities:** Bengaluru/Mysuru founder meetups and incubator cohorts.
- **Hackathons & innovation events:** Use Problem Exchange + Work Proof Passport as structured submission/judging tools.
- **Educational LinkedIn posts:** Honest build logs, rubric templates, and engineering interview prep guides (zero fabricated metrics).
- **Workshops:** Hands-on "Build Your First Reviewed Backend API" clinics.
- **Campus ambassadors:** Select 1–2 responsible student leads per pilot college with clear community conduct rules.

---

## 6. Partnership System & CRM Workflow
Implemented live in software:
- **Public inbound forms:** `/demo`, `/partnerships`, `/for-colleges`, `/for-companies`, `/contact` backed by `POST /api/public/partnerships` and `POST /api/public/contact` (requires explicit consent checkbox, rate-limited).
- **Database table:** `partnership_enquiries` (`database/migrations/005_partnerships_and_growth.sql`).
- **Admin CRM Console:** `/dashboard/admin` → **Partnerships CRM** (`GET/PATCH /api/admin/partnerships`) supporting 5 partner tracks (`college`, `startup`, `company`, `mentor`, `sponsor`) plus `demo` and `contact` across stages:
  `new` → `contacted` → `discovery_call` → `pilot_proposed` → `active_partner` / `declined`.

---

## 7. Growth Experiments Matrix

| # | Hypothesis | Channel | Primary Metric | Stop / Pivot Threshold |
|---|---|---|---|---|
| 1 | Employers respond faster to a 1-page Work Proof Passport link than PDF resumes | Bengaluru startup outreach | Employer reply / interview-invite rate | `<10%` reply across 20 targeted startups → revisit problem brief scope |
| 2 | Scoped 3-week Problem Exchange briefs hit higher completion than open-ended capstone prompts | Mysuru pilot department | `projects_completed / projects_started` | `<30%` completion → shorten brief to 1–2 milestones + mentor office hours |
| 3 | Faculty endorsement increases recruiter trust & student retention | College pilot cohort | `returning_users` & recruiter inspections | `<20%` week-2 return → simplify portfolio update flow |
| 4 | Companies pay for Featured Boosts / Starter plans once they get ≥3 quality submissions | Inbound pilot partners | `paid_conversions` after free trial | `0` conversions after 10 completed briefs → adjust pricing tiers in Admin |

---

## 8. Growth KPIs & Exact Definitions
Tracked live inside `/dashboard/admin` → **Growth Analytics** (`GET /api/admin/growth`):

| KPI | Exact Definition |
|---|---|
| `registered_users` | Total accounts in `users` (seeded baseline separated from organic sign-ups) |
| `verified_users` | Accounts with `verification_status = 'verified'` |
| `active_students` | Accounts with `role = 'student'` and `is_active = true` |
| `active_companies` | Accounts with `role = 'company'` and `is_active = true` |
| `published_opportunities` | Open, moderation-approved listings and Problem Exchange briefs |
| `applications_count` | Total submitted opportunity applications |
| `projects_started` | Total project/challenge records created |
| `projects_completed` | Projects with `status = 'submitted'` or `'verified'` |
| `returning_users` | Distinct accounts with `≥2` recorded events in `user_activity_events` |
| `paid_conversions` | Distinct accounts with verified non-demo paid order or active non-demo paid subscription |
| `customer_retention_pct` | Active/trialing non-demo subscriptions ÷ total non-demo subscriptions (falls back to `returning_users / registered_users` before paid subs exist) |

---

## 9. Risks & Mitigation

| Risk | Likelihood | Mitigation |
|---|---|---|
| **Cold-start chicken-and-egg** (no students without companies & vice versa) | High | Lock supply & demand together in a small Mysuru/Bengaluru cohort: recruit 5 problem sponsors *before* opening student sign-ups. |
| **Low project completion rates** | High | Keep briefs crisp (1–2 concrete deliverables, 2–4 weeks), require milestone check-ins, and match squads via Collaboration Hub. |
| **Unverified / low-quality reviews** | Medium | Gate `verified` status exclusively behind verified company/college accounts; audit-log every review and endorsement. |
| **Placement office adoption lag** | Medium | Offer zero-risk single-department pilot with CSV export compatible with existing spreadsheets (no ERP replacement pitch). |
| **Regulatory / privacy / payment liability** | Medium | Maintain `18+` gate, explicit DPDP-aligned consent, artifact privacy controls, zero raw card storage, and keep `LIVE_PAYMENTS_ENABLED=false` until GST/RBI counsel review. |

---

## 10. Next 90-Day Expansion Roadmap (Days 91–180)
- **Days 91–120:** Consolidate verified Mysuru–Bengaluru pilot learnings, automate `axe-core` accessibility & Sentry/Log Drain monitoring, cut over to live Supabase (`ap-south-1`), Upstash Redis rate limiting, and Razorpay test-to-live compliance.
- **Days 121–150:** Expand to 5–8 Karnataka institutions (Hubballi–Dharwad, Mangaluru, Manipal) using permissioned pilot case studies and repeat-employer referrals.
- **Days 151–180:** Open selective remote Indian hubs (Pune, Chennai, Hyderabad) and prepare USD institutional pricing contracts for international campus/employer pilots.
