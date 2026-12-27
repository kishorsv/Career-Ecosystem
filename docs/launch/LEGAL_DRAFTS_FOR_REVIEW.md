# Career Ecosystem — Draft Legal & Policy Package

> **IMPORTANT DISCLAIMER:** All sections below are **internal working drafts prepared for review by qualified Indian legal counsel and a Chartered Accountant (CA)**. They do **not** constitute legal advice and **must not** be represented as legally compliant until reviewed, localised with the registered entity name/address/GSTIN/Grievance Officer details, and formally approved.

**Applicable Indian Frameworks for Counsel Review:**
- Digital Personal Data Protection Act, 2023 (DPDP Act) & DPDP Rules (notice, explicit consent, grievance redressal, data retention & deletion, breach notification)
- Information Technology Act, 2000 & IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 (content moderation, grievance officer SLA)
- Consumer Protection Act, 2019 & Consumer Protection (E-Commerce) Rules, 2020 (pricing transparency, cancellation/refund disclosures, grievance contact)
- Central/State GST Acts (tax invoicing, SAC codes, GSTIN, place of supply for B2B vs B2C SaaS)
- RBI e-Mandate / Card Tokenisation guidelines for recurring INR subscriptions via Razorpay

---

## 1. Terms of Service (Draft Outline)
- **Entity:** `[Insert Registered Legal Entity Name, CIN/LLPIN, Registered Address in Karnataka, India]`
- **Eligibility:** Initial pilot strictly limited to adults aged **18 years and older**.
- **Account Integrity:** Users provide accurate details; organisations undergo domain/registration verification before posting live opportunities or issuing endorsements.
- **No Guaranteed Placement:** Career Ecosystem connects learners, companies, and colleges around work evidence; it does **not** guarantee employment, internships, or admission outcomes.
- **IP Ownership:** Students retain intellectual property ownership of their original project repositories unless explicitly assigned under a separate signed project sponsorship agreement.
- **AI Disclaimer:** AI Career Mentor outputs are advisory only and never create verified skills, scores, certificates, or endorsements.
- **Termination & Liability Cap:** Standard SaaS suspension for fraud/abuse and counsel-reviewed liability limitation + Bengaluru/Karnataka governing law & jurisdiction clause.

## 2. Privacy Policy (Draft Outline)
- **Data Collected:** Account name, email, hashed password (`scrypt` / Supabase Auth), role profile, skills, uploaded evidence metadata, optional academic details (`CGPA` hidden unless enabled), partnership enquiries, payment provider reference IDs (never raw card/CVV/UPI PINs), audit/security logs.
- **Purpose & Lawful Basis:** Explicit consent collected at signup and enquiry forms strictly to operate accounts, verify work evidence, process billing, and respond to support requests.
- **User Rights (DPDP Act Alignment):** Right to access, correct, update visibility controls (`public` / `employers_and_colleges` / `private`), withdraw consent, request deletion, and contact the Grievance Officer (`[insert grievance email]`).
- **Retention & Processors:** Sub-processors disclosed (Vercel hosting, Supabase database/storage, Razorpay payments when live, optional OpenAI/Gemini when configured).

## 3. Cookie Policy (Draft Outline)
- **Essential Cookies Only (Current Implementation):**
  - `ce_server_session` (`HttpOnly`, `SameSite=Lax`, `Secure` on HTTPS) — authenticated session integrity.
  - `sb-*-auth-token` — Supabase Auth SSR session when Supabase keys are active.
  - Theme preference stored in browser `localStorage` (`light`/`dark`).
- **No third-party ad tracking cookies or cross-site marketing pixels are deployed.** Re-review before adding any analytics SDK.

## 4. Community Guidelines & Acceptable Use Policy (Draft Outline)
- Prohibited: plagiarised repositories, fabricated certificates/reviews, discriminatory hiring filters, unpaid bait-and-switch listings disguised as paid roles, spam, credential sharing, malware/script uploads, attempting to bypass RBAC or probe endpoints.
- Enforcement: flagged via Admin Moderation Queue → warning, content removal, or account suspension with immutable audit log entry.

## 5. Data Deletion Policy (Draft Outline)
- Users may submit deletion requests via `[support/privacy email]`.
- Target SLA (for counsel sign-off): identity verification within 3 business days, deletion/anonymisation of personal profile & uploaded storage objects within 30 days, retaining legally mandated GST invoice/tax ledger records and anonymised security audit logs as required by Indian tax law.

## 6. Refund & Cancellation Policy (Draft Outline)
- **Free Tier:** Student Free requires no payment.
- **Cancellations:** Users may cancel at period end (retaining access through renewal date) or request immediate cancellation in `/dashboard/{role}` → `Billing & Plans`.
- **Refund Window:** To be finalised by counsel/finance (e.g. duplicate charges, failed fulfilment of Featured/Sponsored boosts, or discretionary pro-rata/7-day cooling-off refunds). Refunds are issued strictly back to the original payment source via Razorpay and tracked in `refund_records`.

## 7. Company Partnership Agreement (Key Clauses for Counsel)
- Organisation verification warranty; genuine role/challenge descriptions; lawful stipend/payment handling outside platform; clear acceptance of **`Sponsored` / `Featured`** labelling rules; rubric fairness & non-discrimination; IP & confidentiality terms for Problem Exchange briefs; termination rights for policy violations.

## 8. College Partnership Agreement / MOU (Key Clauses for Counsel)
- Single-department pilot scope & timeline (e.g. 90 days, no multi-year lock-in); student age attestation (`18+`) & independent student consent; faculty endorsement accountability; data sharing limits (only artifacts students choose to share with colleges/employers); permission requirement before using institution name/logo in marketing; zero guaranteed-placement representation.
