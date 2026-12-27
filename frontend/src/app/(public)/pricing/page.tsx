import { PricingSection } from "@/components/PricingSection";

export default function PricingPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <div style={{ paddingTop: "var(--s-6)" }}>
          <PricingSection showComparison />
        </div>

        <section
          className="section section--auto ground-surface"
          aria-labelledby="pricing-faq-h"
        >
          <div className="wrap">
            <h2 id="pricing-faq-h">Billing, GST, and payment security</h2>
            <div className="grid ce-mt-7">
              <article className="card span-4">
                <h3>Configurable database pricing</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Every Student, Company, and College plan price, trial period,
                  and quota is served directly from the database and managed by
                  Platform Administrators.
                </p>
              </article>
              <article className="card span-4">
                <h3>Razorpay verification &amp; GST invoices</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Orders, GST calculations, HMAC-SHA256 signatures, webhook
                  deduplication, and refunds are verified server-side. Raw card
                  numbers and CVVs are never stored.
                </p>
              </article>
              <article className="card span-4">
                <h3>Transparent sponsored listings</h3>
                <p className="muted" style={{ marginTop: "var(--s-3)" }}>
                  Companies can boost active internships, jobs, or Problem
                  Exchange challenges. All promoted content carries a clear
                  Featured or Sponsored label for students.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
