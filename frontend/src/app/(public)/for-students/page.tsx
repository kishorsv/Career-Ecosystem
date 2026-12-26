import Link from "next/link";

const STUDENT_CAPABILITIES = [
  {
    title: "Work Proof Passport",
    text: "Collect verified projects, skill tests, employer feedback, and college endorsements into one shareable career link.",
  },
  {
    title: "Granular Privacy Controls",
    text: "Toggle visibility independently for contact email, CGPA, assessment scores, reviews, and individual artifacts.",
  },
  {
    title: "Skill Gap Intelligence",
    text: "Compare your current verified skill evidence directly against live internship or job specifications before applying.",
  },
  {
    title: "Project Collaboration Hub",
    text: "Form campus squads, split deliverables, track tasks, and ship industry problem statements together.",
  },
  {
    title: "Assessments & Roadmap",
    text: "Complete domain benchmarks and follow ordered learning and project steps tailored to your target roles.",
  },
  {
    title: "Application & Readiness Tracker",
    text: "Monitor every internship, job, and project submission status alongside your live Industry Readiness score.",
  },
];

export default function ForStudentsPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="students-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">For Students · Free Forever</span>
                <h1 id="students-h">
                  Prove what you can build, not just what you list.
                </h1>
                <p className="t-lead">
                  Career Ecosystem helps university students aged 18+ turn
                  practical coursework, internships, and problem-exchange briefs
                  into a verified Work Proof Passport.
                </p>
                <div className="btn-row">
                  <Link
                    className="btn btn--primary"
                    href="/register?role=student"
                  >
                    Join as student
                  </Link>
                  <Link
                    className="btn btn--secondary"
                    href="/dashboard/student"
                  >
                    Open student workspace
                  </Link>
                </div>
              </div>
              <div className="span-5 ce-auth-panel ce-stack-4">
                <h3>Included at ₹0 for learners</h3>
                <ul className="checks">
                  <li>Shareable Work Proof Passport URL</li>
                  <li>Skill Gap checks against open briefs</li>
                  <li>Team workspace for industry sprints</li>
                  <li>Internship, job, and project tracking</li>
                </ul>
              </div>
            </div>

            <div className="grid ce-mt-7">
              {STUDENT_CAPABILITIES.map((item) => (
                <article key={item.title} className="card span-4">
                  <h3>{item.title}</h3>
                  <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                    {item.text}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
