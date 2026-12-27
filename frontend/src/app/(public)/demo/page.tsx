import Image from "next/image";
import Link from "next/link";
import { PartnershipEnquiryForm } from "@/components/PartnershipEnquiryForm";

const WALKTHROUGH_POINTS = [
  {
    title: "Work Proof Passport (Not Just a Resume)",
    text: "Students collect completed projects, GitHub links, server-graded skill assessments, verified company reviews, and college endorsements with granular privacy toggles.",
  },
  {
    title: "Real-World Problem Exchange",
    text: "Startups and established teams publish scoped 2–6 week challenges. Student squads submit evidence and receive structured rubric reviews.",
  },
  {
    title: "Campus-to-Company Bridge",
    text: "Placement offices in Mysuru and Bengaluru track department readiness, issue faculty endorsements, and coordinate verified employer partnerships.",
  },
];

export default function DemoPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="demo-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">Mysuru &amp; Bengaluru Initial Pilot</span>
                <h1 id="demo-h">
                  Build Skills. Prove Your Work. Shape Your Career.
                </h1>
                <p className="t-lead">
                  Request a live walkthrough of Career Ecosystem for your
                  college placement office, startup engineering team, or
                  mentoring cohort. We focus on real work evidence instead of
                  resume keyword guessing.
                </p>

                <div className="grid">
                  {WALKTHROUGH_POINTS.map((item) => (
                    <article key={item.title} className="card span-4">
                      <h3>{item.title}</h3>
                      <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                        {item.text}
                      </p>
                    </article>
                  ))}
                </div>

                <figure
                  style={{
                    margin: 0,
                    borderRadius: "14px",
                    overflow: "hidden",
                    border: "1px solid rgba(31,48,56,0.14)",
                  }}
                >
                  <Image
                    src="/media/platform-overview.png"
                    alt="Career Ecosystem homepage product screenshot showing integrated student, company, and college workspaces"
                    width={1440}
                    height={900}
                    style={{ width: "100%", height: "auto", display: "block" }}
                  />
                  <figcaption
                    className="t-small muted"
                    style={{ padding: "12px 16px", background: "rgba(31,48,56,0.03)" }}
                  >
                    Captured product view of the Career Ecosystem web platform.
                    Pilot dashboards currently display clearly labelled sample data.
                  </figcaption>
                </figure>

                <div className="btn-row">
                  <Link className="btn btn--secondary" href="/passport?slug=aarav-mehta">
                    Inspect sample Work Proof Passport
                  </Link>
                  <Link className="btn btn--secondary" href="/partnerships">
                    Explore partnership tracks
                  </Link>
                </div>
              </div>

              <div className="span-5">
                <PartnershipEnquiryForm
                  defaultType="demo"
                  sourceChannel="demo-page"
                  heading="Request a Live Product Walkthrough"
                  description="Tell us whether you represent a college, startup, established company, or mentor community in Karnataka or beyond."
                  submitLabel="Request Demo"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
