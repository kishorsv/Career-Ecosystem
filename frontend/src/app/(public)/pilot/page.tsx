import Link from "next/link";
import { PartnershipEnquiryForm } from "@/components/PartnershipEnquiryForm";

const ONBOARDING_STEPS = [
  {
    role: "Students (18+)",
    steps: [
      "Register with 18+ confirmation and verify email.",
      "Complete academic profile, skills, and career interests.",
      "Pick a scoped project or Problem Exchange brief.",
      "Publish your Work Proof Passport with custom privacy settings.",
    ],
  },
  {
    role: "Companies & Startups",
    steps: [
      "Register organisation account and submit CIN/domain details.",
      "Complete verification review with the platform team.",
      "Publish one scoped internship, job, or 3-week problem brief.",
      "Evaluate deliverables and issue verified rubric reviews.",
    ],
  },
  {
    role: "Colleges & Placement Offices",
    steps: [
      "Register institution and submit AISHE / authority code.",
      "Set up departments and faculty coordinators.",
      "Invite one consenting cohort of 18+ students.",
      "Track readiness, endorsements, and export CSV reports.",
    ],
  },
];

export default function PilotPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="pilot-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">Controlled Pilot — Mysuru &amp; Bengaluru</span>
                <h1 id="pilot-h">
                  Join our founding Karnataka pilot cohort.
                </h1>
                <p className="t-lead">
                  Career Ecosystem is launching selectively in Mysuru and
                  Bengaluru so students, startups, and placement teams get
                  hands-on onboarding. We do not publish partner logos or case
                  studies without explicit permission and verified results.
                </p>

                <div className="grid">
                  {ONBOARDING_STEPS.map((track) => (
                    <article key={track.role} className="card span-4">
                      <h3>{track.role}</h3>
                      <ol style={{ marginTop: "var(--s-3)", paddingLeft: "18px", fontSize: "0.9rem", lineHeight: 1.6 }}>
                        {track.steps.map((s) => (
                          <li key={s} className="muted">{s}</li>
                        ))}
                      </ol>
                    </article>
                  ))}
                </div>

                <article className="card">
                  <h3>Pilot support &amp; feedback</h3>
                  <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                    Every pilot participant gets direct email support during
                    Days 1–90 (response target: 1 business day). Use the form
                    to request an invite or share structured product feedback.
                  </p>
                  <div className="btn-row" style={{ marginTop: "var(--s-4)" }}>
                    <Link className="btn btn--secondary" href="/demo">
                      Request walkthrough
                    </Link>
                    <Link className="btn btn--secondary" href="/contact">
                      Contact support
                    </Link>
                    <Link className="btn btn--secondary" href="/register">
                      Create account
                    </Link>
                  </div>
                </article>
              </div>

              <div className="span-5">
                <PartnershipEnquiryForm
                  defaultType="demo"
                  allowTypeSelection
                  sourceChannel="pilot-page"
                  heading="Request Pilot Invite or Share Feedback"
                  description="Select your track (College, Startup, Company, Mentor, Sponsor, or Walkthrough). No cold marketing emails."
                  submitLabel="Submit Pilot Request / Feedback"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
