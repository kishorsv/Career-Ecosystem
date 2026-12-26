import { Award, Briefcase, CheckCircle2, Compass, FolderGit2, GraduationCap, Layers, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

const INNOVATIONS = [
  {
    code: "01",
    name: "Work Proof Passport",
    icon: ShieldCheck,
    summary:
      "Evidence-backed student career profile combining completed projects, verified skills, assessments, employer reviews, and faculty endorsements with strict privacy controls.",
    route: "/passport?slug=aarav-mehta",
    cta: "Inspect sample passport",
  },
  {
    code: "02",
    name: "Skill Gap Intelligence",
    icon: Compass,
    summary:
      "Compares verified student evidence against role requirements to report exact skill match percentages and missing proof areas.",
    route: "/dashboard/student",
    cta: "Check skill gaps",
  },
  {
    code: "03",
    name: "Real-World Problem Exchange",
    icon: Briefcase,
    summary:
      "Verified employers publish practical 2–6 week industry challenges where students deliver working prototypes and code.",
    route: "/dashboard/company",
    cta: "View problem exchange",
  },
  {
    code: "04",
    name: "Project Collaboration Hub",
    icon: FolderGit2,
    summary:
      "Squad workspace where students assemble project teams, assign deliverables, track checklists, and link shared repositories.",
    route: "/dashboard/student",
    cta: "Open collaboration hub",
  },
  {
    code: "05",
    name: "Industry Readiness Tracker",
    icon: Layers,
    summary:
      "Tracks accumulated practical proof across projects, assessments, and endorsements on a 0–100 readiness index.",
    route: "/dashboard/student",
    cta: "Track readiness",
  },
  {
    code: "06",
    name: "Verified Project Reviews",
    icon: CheckCircle2,
    summary:
      "Structured scoring and rubric comments issued by authorised company reviewers or campus faculty mentors.",
    route: "/dashboard/company",
    cta: "Review submissions",
  },
  {
    code: "07",
    name: "Career Path Intelligence",
    icon: Award,
    summary:
      "Ordered learning and project roadmap recommendations mapped directly from target roles and current skill gaps.",
    route: "/dashboard/student",
    cta: "View roadmap",
  },
  {
    code: "08",
    name: "Campus-to-Company Bridge",
    icon: GraduationCap,
    summary:
      "Direct institutional workflow linking verified college departments with partner companies for internships and placements.",
    route: "/dashboard/college",
    cta: "Explore campus bridge",
  },
];

export default function FeaturesPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="feat-h">
          <div className="wrap">
            <PageHeader
              badge="Platform Capabilities"
              title="Eight verified modules connecting education to work."
              lead="Every capability runs on deterministic PostgreSQL data, role-based permissions, and structured human verification."
              headingId="feat-h"
              primaryCta={{ label: "Start free account", href: "/register" }}
              secondaryCta={{
                label: "Inspect sample passport",
                href: "/passport?slug=aarav-mehta",
              }}
            />

            <div className="grid ce-mt-7">
              {INNOVATIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.code} className="card span-6">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span className="step-num">{item.code}</span>
                      <Icon
                        style={{
                          width: 20,
                          height: 20,
                          color: "var(--accent)",
                        }}
                        aria-hidden="true"
                      />
                    </div>
                    <h2
                      style={{
                        fontSize: "var(--t-h3)",
                        marginTop: "var(--s-4)",
                      }}
                    >
                      {item.name}
                    </h2>
                    <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                      {item.summary}
                    </p>
                    <p style={{ marginTop: "var(--s-4)" }}>
                      <Link className="link" href={item.route}>
                        {item.cta}
                      </Link>
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
