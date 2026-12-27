import Link from "next/link";
import { PartnershipEnquiryForm } from "@/components/PartnershipEnquiryForm";

const TRACKS = [
  {
    title: "Colleges & Universities",
    text: "Run a focused semester pilot with 18+ student cohorts, faculty endorsements, and department readiness tracking.",
  },
  {
    title: "Startups (Mysuru & Bengaluru)",
    text: "Publish scoped engineering or product problem briefs to evaluate practical execution before interviews.",
  },
  {
    title: "Established Companies",
    text: "Collaborate with placement offices across verified skills, rubric evaluations, and structured hiring pipelines.",
  },
  {
    title: "Industry Mentors & Reviewers",
    text: "Guide student squads on real deliverables and provide transparent rubric feedback without grading inflation.",
  },
  {
    title: "Project Sponsors",
    text: "Sponsor campus innovation sprints and clearly labelled Problem Exchange challenges with measurable outcomes.",
  },
];

export default function PartnershipsPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="partnerships-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">Karnataka Pilot Partner Network</span>
                <h1 id="partnerships-h">
                  Partner with Career Ecosystem from pilot to scale.
                </h1>
                <p className="t-lead">
                  We are intentionally starting small in Mysuru and Bengaluru
                  so every college, startup, mentor, and sponsor gets hands-on
                  onboarding and feedback loops before wider expansion.
                </p>

                <div className="grid">
                  {TRACKS.map((track) => (
                    <article key={track.title} className="card span-6">
                      <h3>{track.title}</h3>
                      <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                        {track.text}
                      </p>
                    </article>
                  ))}
                </div>

                <div className="btn-row">
                  <Link className="btn btn--secondary" href="/for-colleges">
                    For Colleges
                  </Link>
                  <Link className="btn btn--secondary" href="/for-companies">
                    For Companies
                  </Link>
                  <Link className="btn btn--secondary" href="/pricing">
                    View transparent pricing
                  </Link>
                </div>
              </div>

              <div className="span-5">
                <PartnershipEnquiryForm
                  defaultType="college"
                  allowTypeSelection
                  sourceChannel="partnerships-page"
                  heading="Submit a Partnership Enquiry"
                  description="All submissions are tracked in our partnership CRM with email follow-up only — zero spam or cold lists."
                  submitLabel="Send Partnership Request"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
