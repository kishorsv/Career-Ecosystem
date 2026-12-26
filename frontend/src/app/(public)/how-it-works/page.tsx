import Link from "next/link";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Create your verified role workspace",
    desc: "Students (18+), verified companies, and college placement teams register under dedicated role permissions and complete institutional verification.",
  },
  {
    step: "02",
    title: "Publish real-world briefs and opportunities",
    desc: "Employers post internships, full-time openings, or practical Problem Exchange challenges with explicit required skills and deliverable rubrics.",
  },
  {
    step: "03",
    title: "Collaborate and submit proof artifacts",
    desc: "Students work individually or inside Project Collaboration Hub squads, submitting repositories, assessments, and uploaded deliverables.",
  },
  {
    step: "04",
    title: "Receive signed reviews and campus endorsements",
    desc: "Authorised company mentors and college faculty issue structured scores and endorsements that update the student Work Proof Passport.",
  },
  {
    step: "05",
    title: "Filter by verified skills and track placements",
    desc: "Hiring teams discover candidates by proven artifacts while colleges track internship approvals, readiness indexes, and placement offers.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="how-h">
          <div className="wrap">
            <div className="section-head">
              <span className="ce-badge">Platform Workflow</span>
              <h1 id="how-h" className="ce-mt-6">
                From campus coursework to verified hiring decisions.
              </h1>
              <p className="t-lead ce-mt-6">
                Every action inside Career Ecosystem links back to concrete
                deliverables, structured reviews, and auditable outcomes.
              </p>
            </div>

            <div className="grid ce-mt-7">
              {WORKFLOW_STEPS.map((item) => (
                <article key={item.step} className="card span-4">
                  <span className="step-num">{item.step}</span>
                  <h2 style={{ fontSize: "var(--t-h3)", marginTop: "var(--s-4)" }}>
                    {item.title}
                  </h2>
                  <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                    {item.desc}
                  </p>
                </article>
              ))}
            </div>

            <div className="ce-auth-panel ce-mt-7">
              <div className="grid">
                <div className="span-7 ce-stack-4">
                  <h2>Inspect the Work Proof Passport</h2>
                  <p className="muted">
                    See how projects, skill assessment scores, company reviews,
                    and college endorsements come together in a privacy-controlled
                    student portfolio.
                  </p>
                </div>
                <div
                  className="span-5"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: "var(--s-3)",
                    flexWrap: "wrap",
                  }}
                >
                  <Link
                    className="btn btn--primary"
                    href="/passport?slug=aarav-mehta"
                  >
                    Open sample passport
                  </Link>
                  <Link className="btn btn--secondary" href="/register">
                    Create account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
