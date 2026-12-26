"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

export function PricingSection() {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  const companyPrice = billing === "monthly" ? "₹12,500" : "₹10,000";
  const collegePrice = billing === "monthly" ? "₹24,000" : "₹20,000";
  const billingNote =
    billing === "monthly"
      ? "Billed monthly in INR"
      : "Billed annually (save 17–20%)";

  return (
    <section
      className="section ground-surface"
      id="pricing"
      style={{ "--hm": 2 } as CSSProperties}
      aria-labelledby="pricing-h"
    >
      <div className="wrap">
        <div
          className="section-head"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "var(--s-5)",
          }}
        >
          <div>
            <h2 id="pricing-h">
              Platform pricing in India and globally.{" "}
              <span className="muted">Free forever for verified students.</span>
            </h2>
          </div>
          <div className="tabs" role="tablist" aria-label="Billing interval">
            <button
              type="button"
              role="tab"
              aria-selected={billing === "monthly"}
              className={`tab ${billing === "monthly" ? "is-on" : ""}`}
              onClick={() => setBilling("monthly")}
            >
              Monthly billing
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billing === "annual"}
              className={`tab ${billing === "annual" ? "is-on" : ""}`}
              onClick={() => setBilling("annual")}
            >
              Annual billing
            </button>
          </div>
        </div>

        <div className="grid" style={{ marginTop: "var(--s-6)" }}>
          <article className="card card--plan span-4">
            <h3>Students</h3>
            <p className="muted">For college learners aged 18+ building work proof</p>
            <p className="price" data-monthly="₹0" data-yearly="₹0">
              ₹0 <span className="t-small muted">/ month</span>
            </p>
            <p className="t-small muted">Free for individual student accounts</p>
            <Link
              className="btn btn--secondary"
              href="/register?role=student"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Join as student
            </Link>
            <ul className="checks">
              <li>Shareable Work Proof Passport</li>
              <li>Granular evidence privacy controls</li>
              <li>Real-World Problem Exchange access</li>
              <li>Skill gap and roadmap tracking</li>
            </ul>
          </article>

          <article className="card card--plan is-featured span-4">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <h3>Companies</h3>
              <span className="badge">Most popular</span>
            </div>
            <p className="muted">For employers hiring verified campus builders</p>
            <p className="price" data-monthly="₹12,500" data-yearly="₹10,000">
              {companyPrice} <span className="t-small muted">/ month</span>
            </p>
            <p className="t-small muted">{billingNote}</p>
            <Link
              className="btn btn--primary"
              href="/register?role=company"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Get team access
            </Link>
            <ul className="checks">
              <li>Organisation verification badge</li>
              <li>Internships, jobs, and problem briefs</li>
              <li>Verified skill search and shortlisting</li>
              <li>Rubric reviews and interview scheduling</li>
            </ul>
          </article>

          <article className="card card--plan span-4">
            <h3>Colleges</h3>
            <p className="muted">For universities, institutes, and placement offices</p>
            <p className="price" data-monthly="₹24,000" data-yearly="₹20,000">
              {collegePrice} <span className="t-small muted">/ month</span>
            </p>
            <p className="t-small muted">{billingNote}</p>
            <Link
              className="btn btn--secondary"
              href="/contact?topic=college"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Contact campus team
            </Link>
            <ul className="checks">
              <li>Department and programme tracking</li>
              <li>Faculty project endorsements</li>
              <li>Campus-to-Company partnership bridge</li>
              <li>Placement reports and CSV exports</li>
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
