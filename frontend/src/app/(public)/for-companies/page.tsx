import Link from "next/link";
import { PartnershipEnquiryForm } from "@/components/PartnershipEnquiryForm";

const COMPANY_CAPABILITIES = [
  {
    title: "Verified Organisation Badge",
    text: "Complete domain and corporate registration verification to publish trusted campus roles and briefs.",
  },
  {
    title: "Internships, Jobs & Problem Exchange",
    text: "Post paid internships, full-time engineering roles, or practical 2–6 week industry challenges.",
  },
  {
    title: "Search by Verified Skills",
    text: "Filter student candidates by completed artifacts, rubric ratings, and benchmark scores instead of keyword guesses.",
  },
  {
    title: "Shortlisting & Interview Scheduling",
    text: "Move candidates smoothly across review stages, assign skill assessments, and schedule interview links.",
  },
  {
    title: "Structured Project Evaluation",
    text: "Grade student deliverables with explicit feedback that issues signed evidence onto their Work Proof Passport.",
  },
  {
    title: "Hiring Analytics & Team Access",
    text: "Monitor pipeline conversion rates, skill supply across partner campuses, and collaborate with hiring reviewers.",
  },
];

export default function ForCompaniesPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="companies-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-7 ce-stack-5">
                <span className="ce-badge">For Companies &amp; Hiring Teams</span>
                <h1 id="companies-h">
                  Hire campus builders backed by reviewed work.
                </h1>
                <p className="t-lead">
                  Publish real-world engineering or product briefs, evaluate
                  student deliverables directly, and recruit verified talent
                  across Indian and international campuses.
                </p>
                <div className="btn-row">
                  <Link
                    className="btn btn--primary"
                    href="/register?role=company"
                  >
                    Get team access
                  </Link>
                  <Link
                    className="btn btn--secondary"
                    href="/dashboard/company"
                  >
                    Open company workspace
                  </Link>
                </div>
              </div>
              <div className="span-5">
                <PartnershipEnquiryForm
                  defaultType="company"
                  allowTypeSelection
                  sourceChannel="for-companies-page"
                  heading="Publish a pilot challenge or hiring partnership"
                  description="Startups, established companies, mentors, and challenge sponsors in Karnataka can request onboarding here."
                  submitLabel="Request Company Partnership"
                />
              </div>
            </div>

            <div className="grid ce-mt-7">
              {COMPANY_CAPABILITIES.map((item) => (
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
