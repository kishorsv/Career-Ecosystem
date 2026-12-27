"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { PlanAudience, PricingPlan } from "@/lib/types";

interface PlansApiResponse {
  plans: PricingPlan[];
  currency: string;
  gst_rate_pct: number;
  live_payments_enabled: boolean;
  provider_mode: "razorpay_live" | "razorpay_test" | "razorpay_sandbox_local";
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function PricingSection({ showComparison = false }: { showComparison?: boolean }) {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [audience, setAudience] = useState<PlanAudience>("company");
  const [data, setData] = useState<PlansApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/billing/plans", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load configurable pricing catalog.");
        return (await res.json()) as PlansApiResponse;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Pricing catalog unavailable.");
      });
    return () => {
      active = false;
    };
  }, []);

  const visiblePlans = (data?.plans || [])
    .filter((p) => p.audience === audience)
    .sort((a, b) => a.sort_order - b.sort_order);

  const allAudiences: PlanAudience[] = ["student", "company", "college"];
  const spanClass = visiblePlans.length === 2 ? "span-6" : "span-4";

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
              Transparent database-driven pricing.{" "}
              <span className="muted">Free student core, scalable campus &amp; employer tiers.</span>
            </h2>
            {data && (
              <p className="t-small muted" style={{ marginTop: "var(--s-2)" }}>
                Prices in {data.currency} (excl. {data.gst_rate_pct}% GST).{" "}
                {data.live_payments_enabled
                  ? "Live Razorpay billing enabled."
                  : "Razorpay sandbox/test mode active — no live card charges enabled."}
              </p>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--s-3)" }}>
            <div className="tabs" role="tablist" aria-label="Customer category">
              {allAudiences.map((aud) => (
                <button
                  key={aud}
                  type="button"
                  role="tab"
                  aria-selected={audience === aud}
                  className={`tab ${audience === aud ? "is-on" : ""}`}
                  onClick={() => setAudience(aud)}
                  style={{ textTransform: "capitalize" }}
                >
                  {aud === "student" ? "Students" : aud === "company" ? "Companies" : "Colleges"}
                </button>
              ))}
            </div>

            <div className="tabs" role="tablist" aria-label="Billing interval">
              <button
                type="button"
                role="tab"
                aria-selected={billing === "monthly"}
                className={`tab ${billing === "monthly" ? "is-on" : ""}`}
                onClick={() => setBilling("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={billing === "annual"}
                className={`tab ${billing === "annual" ? "is-on" : ""}`}
                onClick={() => setBilling("annual")}
              >
                Annual
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div
            className="card"
            style={{ marginTop: "var(--s-6)", borderColor: "#b45309" }}
            role="alert"
          >
            <p className="muted">{error}</p>
          </div>
        )}

        {!data && !error && (
          <div className="grid" style={{ marginTop: "var(--s-6)" }}>
            {[1, 2, 3].map((idx) => (
              <article key={idx} className="card card--plan span-4" aria-busy="true">
                <p className="muted">Loading configurable plan pricing...</p>
              </article>
            ))}
          </div>
        )}

        {data && (
          <div className="grid" style={{ marginTop: "var(--s-6)" }}>
            {visiblePlans.map((plan) => {
              const displayPrice =
                billing === "monthly"
                  ? plan.monthly_price_inr
                  : plan.annual_price_inr;
              const monthlyEquivalent =
                billing === "annual" && plan.annual_price_inr > 0
                  ? Math.round(plan.annual_price_inr / 12)
                  : plan.monthly_price_inr;
              const ctaHref = `/dashboard/${plan.audience}`;

              return (
                <article
                  key={plan.slug}
                  className={`card card--plan ${plan.is_featured ? "is-featured" : ""} ${spanClass}`}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <h3>{plan.tier_name}</h3>
                    <div style={{ display: "flex", gap: "6px" }}>
                      {plan.trial_days > 0 && (
                        <span className="badge">{plan.trial_days}-day trial</span>
                      )}
                      {plan.is_featured && <span className="badge">Recommended</span>}
                    </div>
                  </div>
                  <p className="muted">{plan.tagline}</p>
                  <p className="price">
                    {formatInr(displayPrice)}{" "}
                    <span className="t-small muted">
                      / {billing === "monthly" ? "month" : "year"}
                    </span>
                  </p>
                  <p className="t-small muted">
                    {displayPrice === 0
                      ? "Free forever for eligible accounts"
                      : billing === "annual"
                        ? `Equivalent to ${formatInr(monthlyEquivalent)}/month · excl. ${data.gst_rate_pct}% GST`
                        : `Billed monthly in INR · excl. ${data.gst_rate_pct}% GST`}
                  </p>
                  <Link
                    className={`btn ${plan.is_featured ? "btn--primary" : "btn--secondary"}`}
                    href={displayPrice === 0 ? `/register?role=${plan.audience}` : ctaHref}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    {displayPrice === 0 ? "Start free" : `Manage ${plan.tier_name}`}
                  </Link>
                  <ul className="checks">
                    {plan.features.map((feat) => (
                      <li key={feat}>{feat}</li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}

        {showComparison && data && (
          <div style={{ marginTop: "var(--s-7)" }}>
            <h3 style={{ marginBottom: "var(--s-4)" }}>Full plan comparison across all tiers</h3>
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: "680px",
                  fontSize: "0.9rem",
                }}
              >
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--line, #cbd5db)", textAlign: "left" }}>
                    <th style={{ padding: "12px 10px" }}>Audience</th>
                    <th style={{ padding: "12px 10px" }}>Plan Tier</th>
                    <th style={{ padding: "12px 10px" }}>Monthly (INR)</th>
                    <th style={{ padding: "12px 10px" }}>Annual (INR)</th>
                    <th style={{ padding: "12px 10px" }}>Free Trial</th>
                    <th style={{ padding: "12px 10px" }}>Key Limits</th>
                  </tr>
                </thead>
                <tbody>
                  {data.plans.map((p) => {
                    const limitBits: string[] = [];
                    if (p.limits.ai_mentor_hourly) limitBits.push(`${p.limits.ai_mentor_hourly} AI calls/hr`);
                    if (p.limits.max_listings) limitBits.push(`${p.limits.max_listings} listings`);
                    if (p.limits.featured_slots) limitBits.push(`${p.limits.featured_slots} featured slots`);
                    if (p.limits.max_students) limitBits.push(`${p.limits.max_students.toLocaleString("en-IN")} students`);
                    if (p.limits.max_campuses) limitBits.push(`${p.limits.max_campuses} campus(es)`);
                    return (
                      <tr
                        key={p.slug}
                        style={{ borderBottom: "1px solid rgba(31,48,56,0.1)" }}
                      >
                        <td style={{ padding: "12px 10px", textTransform: "capitalize" }}>{p.audience}</td>
                        <td style={{ padding: "12px 10px", fontWeight: 600 }}>{p.tier_name}</td>
                        <td style={{ padding: "12px 10px", fontFamily: "var(--font-mono)" }}>
                          {formatInr(p.monthly_price_inr)}
                        </td>
                        <td style={{ padding: "12px 10px", fontFamily: "var(--font-mono)" }}>
                          {formatInr(p.annual_price_inr)}
                        </td>
                        <td style={{ padding: "12px 10px" }}>
                          {p.trial_days > 0 ? `${p.trial_days} days` : "—"}
                        </td>
                        <td style={{ padding: "12px 10px" }} className="muted">
                          {limitBits.join(" · ") || "Core workspace"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
