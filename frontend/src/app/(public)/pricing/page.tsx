import { PricingSection } from "@/components/PricingSection";

export default function PricingPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <div style={{ paddingTop: "var(--s-6)" }}>
          <PricingSection />
        </div>

        <section
          className="section section--auto ground-surface"
          aria-labelledby="pricing-faq-h"
        >
          <div className="wrap">
            <h2 id="pricing-faq-h">Billing and pilot licensing details</h2>
            <div className="grid ce-mt-7">
              <article className="card span-4">
                <h3>India and global billing</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Indian pilot plans bill in INR with GST invoicing. Global
                  campuses and employers can request USD institutional
                  agreements.
                </p>
              </article>
              <article className="card span-4">
                <h3>Student accounts stay free</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Learners aged 18+ never pay to build a Work Proof Passport,
                  complete skill checks, or apply to opportunities.
                </p>
              </article>
              <article className="card span-4">
                <h3>Pilot verification included</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Every company and college onboarding plan includes domain
                  verification, role access setup, and audit logging.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
