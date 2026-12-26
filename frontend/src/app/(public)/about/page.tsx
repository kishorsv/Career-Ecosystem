import { Globe, Lock, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

export default function AboutPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="about-h">
          <div className="wrap">
            <PageHeader
              badge="About Career Ecosystem"
              title="Practical hiring infrastructure for universities and teams."
              lead="Career Ecosystem connects university education, demonstrable skills, real-world company briefs, internships, and placement tracking in one system. Launching in India first, architected for international campuses and employers."
              headingId="about-h"
              primaryCta={{ label: "Start free account", href: "/register" }}
              secondaryCta={{ label: "Contact campus team", href: "/contact" }}
              aside={
                <>
                  <h3>Core design principles</h3>
                  <ul className="checks">
                    <li>Work evidence carries higher weight than static claims</li>
                    <li>Students own granular Work Proof Passport visibility</li>
                    <li>Colleges and employers co-sign verified project outcomes</li>
                    <li>Zero fabricated AI metrics or unverified counts</li>
                  </ul>
                </>
              }
            />

            <div className="grid ce-mt-7">
              <article className="card span-4">
                <Globe
                  style={{ width: 20, height: 20, color: "var(--accent)" }}
                  aria-hidden="true"
                />
                <h3 style={{ marginTop: "var(--s-3)" }}>India-first rollout</h3>
                <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                  Built around Indian engineering and degree cohorts, INR
                  stipend and CTC standards, AISHE/NAAC reporting exports, and
                  multiregion scalability.
                </p>
              </article>
              <article className="card span-4">
                <ShieldCheck
                  style={{ width: 20, height: 20, color: "var(--accent)" }}
                  aria-hidden="true"
                />
                <h3 style={{ marginTop: "var(--s-3)" }}>Adult pilot eligibility</h3>
                <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                  Initial pilot accounts require users to confirm they are aged
                  18 or older and consent explicitly before publishing Work
                  Proof Passport items.
                </p>
              </article>
              <article className="card span-4">
                <Lock
                  style={{ width: 20, height: 20, color: "var(--accent)" }}
                  aria-hidden="true"
                />
                <h3 style={{ marginTop: "var(--s-3)" }}>Security and auditability</h3>
                <p className="muted" style={{ marginTop: "var(--s-2)" }}>
                  PostgreSQL row-level policies, FastAPI server validation,
                  Supabase authentication, file upload caps, and immutable admin
                  audit logs protect every record.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
