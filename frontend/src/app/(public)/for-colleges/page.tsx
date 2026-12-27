import Link from "next/link";
import { PartnershipEnquiryForm } from "@/components/PartnershipEnquiryForm";

const COLLEGE_CAPABILITIES = [
  {
    title: "Department & Programme Management",
    text: "Organise cohorts across UG, PG, and diploma programmes with department heads and readiness metrics.",
  },
  {
    title: "Student Performance Analytics",
    text: "Monitor skill verification rates, assessment pass trends, and Industry Readiness scores by department.",
  },
  {
    title: "Faculty Endorsements & Coordination",
    text: "Let faculty coordinators verify capstone projects and sign official campus endorsements on student passports.",
  },
  {
    title: "Campus-to-Company Bridge",
    text: "Build structured partnerships with verified employers for Problem Exchange cohorts and campus drives.",
  },
  {
    title: "Internship & Placement Tracking",
    text: "Follow every internship approval, interview stage, and final offer across academic batches in one view.",
  },
  {
    title: "Reports & Audit Exports",
    text: "Generate downloadable CSV placement summaries and accreditation-ready cohort breakdowns.",
  },
];

export default function ForCollegesPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="colleges-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">For Colleges &amp; Placement Offices</span>
                <h1 id="colleges-h">
                  Connect departments directly to verified employers.
                </h1>
                <p className="t-lead">
                  Give placement cells, faculty mentors, and department heads
                  visibility into student skill readiness, active internships,
                  and employer partnerships.
                </p>
                <div className="btn-row">
                  <Link
                    className="btn btn--primary"
                    href="/register?role=college"
                  >
                    Register institution
                  </Link>
                  <Link
                    className="btn btn--secondary"
                    href="/dashboard/college"
                  >
                    Open college workspace
                  </Link>
                </div>
              </div>
              <div className="span-5">
                <PartnershipEnquiryForm
                  defaultType="college"
                  sourceChannel="for-colleges-page"
                  heading="Partner your college for our Mysuru–Bengaluru pilot"
                  description="No upfront multi-year commitment. Start with one department or placement cohort."
                  submitLabel="Request College Pilot"
                />
              </div>
            </div>

            <div className="grid ce-mt-7">
              {COLLEGE_CAPABILITIES.map((item) => (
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
