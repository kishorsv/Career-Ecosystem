"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Download,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ModalDialog,
  SectionCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import { apiRequest, getStoredSession, hasLiveServerSession } from "@/lib/api";
import type {
  BillingAddon,
  BillingSubscription,
  InvoiceRecord,
  Opportunity,
  PaymentOrder,
  PricingPlan,
  RefundRecord,
} from "@/lib/types";

interface BillingMePayload {
  subscription: BillingSubscription | null;
  current_plan: PricingPlan | null;
  available_plans: PricingPlan[];
  available_addons: BillingAddon[];
  orders: PaymentOrder[];
  invoices: InvoiceRecord[];
  refunds: RefundRecord[];
  gst_rate_pct: number;
  live_payments_enabled: boolean;
  provider_mode: "razorpay_live" | "razorpay_test" | "razorpay_sandbox_local";
  razorpay_key_id: string | null;
}

interface CheckoutSession {
  order: PaymentOrder;
  provider_mode: string;
  razorpay_key_id: string | null;
  sandbox_checkout_preview: {
    razorpay_payment_id: string;
    razorpay_signature: string;
  } | null;
}

function inr(v: number) {
  return `₹${v.toLocaleString("en-IN")}`;
}

export function BillingDashboardPanel({
  role,
  opportunities = [],
  onFlash,
  onOpportunitiesChanged,
}: {
  role: "student" | "company" | "college";
  opportunities?: Opportunity[];
  onFlash: (msg: string) => void;
  onOpportunitiesChanged?: () => void;
}) {
  const [data, setData] = useState<BillingMePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [selectedOppId, setSelectedOppId] = useState<string>(opportunities[0]?.id || "");
  const [checkout, setCheckout] = useState<CheckoutSession | null>(null);
  const [checkoutMsg, setCheckoutMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const isLiveSession = hasLiveServerSession(getStoredSession());

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isLiveSession) {
      const publicRes = await apiRequest<{
        plans: PricingPlan[];
        addons: BillingAddon[];
        gst_rate_pct: number;
        live_payments_enabled: boolean;
        provider_mode: BillingMePayload["provider_mode"];
      }>(`/api/billing/plans?audience=${role}`);
      setLoading(false);
      if (publicRes.data) {
        setData({
          subscription: null,
          current_plan: publicRes.data.plans[0] || null,
          available_plans: publicRes.data.plans,
          available_addons: publicRes.data.addons,
          orders: [],
          invoices: [],
          refunds: [],
          gst_rate_pct: publicRes.data.gst_rate_pct,
          live_payments_enabled: publicRes.data.live_payments_enabled,
          provider_mode: publicRes.data.provider_mode,
          razorpay_key_id: null,
        });
      } else {
        setError(publicRes.error || "Unable to load billing catalog.");
      }
      return;
    }

    const res = await apiRequest<BillingMePayload>("/api/billing/me");
    setLoading(false);
    if (res.data) {
      setData(res.data);
    } else {
      setError(res.error || "Sign in with a verified account to manage billing.");
    }
  }, [isLiveSession, role]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadBilling();
    });
  }, [loadBilling]);

  const startOrder = async (payload: {
    purpose: PaymentOrder["purpose"];
    plan_slug?: string;
    billing_cycle?: "monthly" | "annual";
    opportunity_id?: string;
  }) => {
    if (!isLiveSession) {
      onFlash("Sign in at /login with a server account to test sandbox checkout orders.");
      return;
    }
    setBusySlug(payload.plan_slug || payload.purpose);
    setCheckoutMsg(null);
    const res = await apiRequest<CheckoutSession & { free_plan_activated?: boolean }>(
      "/api/billing/orders",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    setBusySlug(null);
    if (res.error || !res.data) {
      onFlash(res.error || "Unable to create billing order.");
      return;
    }
    if (res.data.free_plan_activated) {
      onFlash("Switched to free plan immediately.");
      void loadBilling();
      return;
    }
    setCheckout(res.data);
  };

  const verifyCheckout = async (paymentId: string, signature: string) => {
    if (!checkout) return;
    setVerifying(true);
    setCheckoutMsg(null);
    const res = await apiRequest<{
      ok: boolean;
      invoice?: InvoiceRecord;
      already_processed?: boolean;
    }>("/api/billing/verify", {
      method: "POST",
      body: JSON.stringify({
        order_id: checkout.order.order_id,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      }),
    });
    setVerifying(false);
    if (res.error) {
      setCheckoutMsg(`Rejected by server: ${res.error}`);
      return;
    }
    onFlash(
      res.data?.invoice
        ? `Payment verified! Issued ${res.data.invoice.invoice_number} (${inr(res.data.invoice.total_inr)}).`
        : "Payment verified and plan activated."
    );
    setCheckout(null);
    void loadBilling();
    onOpportunitiesChanged?.();
  };

  const failCheckout = async () => {
    if (!checkout) return;
    setVerifying(true);
    await apiRequest("/api/billing/fail", {
      method: "POST",
      body: JSON.stringify({
        order_id: checkout.order.order_id,
        failure_reason: "Simulated issuer decline in Razorpay sandbox.",
      }),
    });
    setVerifying(false);
    onFlash("Recorded failed payment cleanly in order history.");
    setCheckout(null);
    void loadBilling();
  };

  const cancelSubscription = async (immediate: boolean) => {
    if (!data?.subscription) return;
    const res = await apiRequest("/api/billing/cancel", {
      method: "POST",
      body: JSON.stringify({
        subscription_id: data.subscription.id,
        immediate,
      }),
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onFlash(
      immediate
        ? "Subscription cancelled immediately."
        : `Subscription scheduled to cancel on ${data.subscription.renewal_date}.`
    );
    void loadBilling();
  };

  const testRenewal = async (outcome: "paid" | "failed") => {
    if (!data?.subscription) return;
    const res = await apiRequest("/api/billing/renew", {
      method: "POST",
      body: JSON.stringify({
        subscription_id: data.subscription.id,
        simulate_outcome: outcome,
      }),
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onFlash(
      outcome === "paid"
        ? "Sandbox renewal processed and GST invoice issued."
        : "Simulated renewal failure recorded — subscription moved to past_due."
    );
    void loadBilling();
  };

  if (loading) return <LoadingState label="Loading configurable plans & billing history..." />;
  if (error || !data) return <ErrorBanner message={error || "Billing unavailable."} onRetry={loadBilling} />;

  const sub = data.subscription;
  const activePlanSlug = sub?.plan_slug || data.current_plan?.slug;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
        <div className="flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong className="font-semibold">
              {data.live_payments_enabled
                ? "Live Razorpay Payments Active"
                : `Razorpay Sandbox Mode (${data.provider_mode})`}
            </strong>
            <p className="mt-0.5 opacity-80">
              {isLiveSession
                ? "All amounts, 18% GST totals, HMAC-SHA256 signatures, and invoices are verified server-side. No raw card or CVV data is ever stored."
                : "Viewing public configurable catalog. Sign in via /login to create server-verified sandbox orders and download invoices."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadBilling()}
          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-medium"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Current Subscription */}
      <SectionCard
        title="Current Subscription & Renewal"
        subtitle="Server-verified entitlement status synced to your role workspace"
        action={sub ? <StatusBadge status={sub.status} /> : undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-current/12 p-4">
            <div className="text-[11px] uppercase opacity-60">Active Plan</div>
            <div className="mt-1 text-lg font-semibold">
              {sub?.plan_tier || data.current_plan?.tier_name || "Free"}
            </div>
            <div className="mt-0.5 text-xs capitalize opacity-70">
              {sub?.billing_cycle || "monthly"} billing
            </div>
          </div>
          <div className="rounded-xl border border-current/12 p-4">
            <div className="text-[11px] uppercase opacity-60">Plan Fee (excl. GST)</div>
            <div className="mt-1 font-mono text-lg font-semibold">
              {inr(sub?.amount_inr ?? data.current_plan?.monthly_price_inr ?? 0)}
            </div>
            <div className="mt-0.5 text-xs opacity-70">
              GST rate: {data.gst_rate_pct}%
            </div>
          </div>
          <div className="rounded-xl border border-current/12 p-4">
            <div className="text-[11px] uppercase opacity-60">Renewal Date</div>
            <div className="mt-1 text-lg font-semibold">
              {sub?.renewal_date || "—"}
            </div>
            <div className="mt-0.5 text-xs opacity-70">
              {sub?.cancel_at_period_end
                ? "Cancels at period end"
                : sub?.is_demo_record
                  ? "Seeded pilot record"
                  : "Auto-managed"}
            </div>
          </div>
          <div className="rounded-xl border border-current/12 p-4">
            <div className="text-[11px] uppercase opacity-60">Entitlement Limits</div>
            <div className="mt-1 text-xs leading-relaxed opacity-85">
              {data.current_plan?.limits.ai_mentor_hourly && (
                <div>AI Mentor: {data.current_plan.limits.ai_mentor_hourly}/hr</div>
              )}
              {data.current_plan?.limits.max_listings && (
                <div>Listings cap: {data.current_plan.limits.max_listings}</div>
              )}
              {data.current_plan?.limits.max_students && (
                <div>Students cap: {data.current_plan.limits.max_students.toLocaleString("en-IN")}</div>
              )}
              {data.current_plan?.limits.max_campuses && (
                <div>Campuses: {data.current_plan.limits.max_campuses}</div>
              )}
              {!data.current_plan && <div>Standard workspace access</div>}
            </div>
          </div>
        </div>

        {sub && isLiveSession && sub.amount_inr > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-current/10 pt-4 text-xs">
            {!data.live_payments_enabled && (
              <>
                <button
                  type="button"
                  onClick={() => void testRenewal("paid")}
                  className="rounded-full border border-emerald-600/35 px-3 py-1.5 font-medium text-emerald-700 hover:bg-emerald-500/10"
                >
                  Simulate Renewal Success
                </button>
                <button
                  type="button"
                  onClick={() => void testRenewal("failed")}
                  className="rounded-full border border-amber-600/35 px-3 py-1.5 font-medium text-amber-700 hover:bg-amber-500/10"
                >
                  Simulate Renewal Failure
                </button>
              </>
            )}
            {sub.status !== "cancelled" && !sub.cancel_at_period_end && (
              <button
                type="button"
                onClick={() => void cancelSubscription(false)}
                className="rounded-full border border-current/25 px-3 py-1.5 font-medium hover:bg-black/5"
              >
                Cancel at Period End
              </button>
            )}
            {sub.status !== "cancelled" && (
              <button
                type="button"
                onClick={() => void cancelSubscription(true)}
                className="rounded-full border border-red-500/35 px-3 py-1.5 font-medium text-red-700 hover:bg-red-500/10"
              >
                Cancel Immediately
              </button>
            )}
          </div>
        )}
      </SectionCard>

      {/* Upgrade / Downgrade Plan Picker */}
      <SectionCard
        title="Available Plans (Database-Configured)"
        subtitle="Upgrade, downgrade, or switch between monthly and annual INR billing"
        action={
          <div className="flex rounded-full border border-current/15 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-full px-3 py-1 font-medium ${
                billingCycle === "monthly" ? "bg-[#0d7480] text-white" : ""
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={`rounded-full px-3 py-1 font-medium ${
                billingCycle === "annual" ? "bg-[#0d7480] text-white" : ""
              }`}
            >
              Annual
            </button>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.available_plans.map((plan) => {
            const price =
              billingCycle === "annual" ? plan.annual_price_inr : plan.monthly_price_inr;
            const isCurrent = activePlanSlug === plan.slug && sub?.billing_cycle === billingCycle;
            return (
              <div
                key={plan.slug}
                className={`flex flex-col rounded-xl border p-5 ${
                  plan.is_featured
                    ? "border-[#0d7480]/55 bg-[#0d7480]/[0.04]"
                    : "border-current/12"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold">{plan.tier_name}</h3>
                    <p className="mt-1 text-xs opacity-70">{plan.tagline}</p>
                  </div>
                  {plan.trial_days > 0 && (
                    <span className="shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      {plan.trial_days}d trial
                    </span>
                  )}
                </div>
                <div className="mt-4 font-mono text-2xl font-bold">
                  {inr(price)}
                  <span className="ml-1 font-sans text-xs font-normal opacity-65">
                    /{billingCycle === "annual" ? "yr" : "mo"} + {data.gst_rate_pct}% GST
                  </span>
                </div>
                <ul className="mt-4 flex-1 space-y-1.5 text-xs opacity-85">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0d7480]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={isCurrent || busySlug === plan.slug}
                  onClick={() =>
                    void startOrder({
                      purpose: "subscription",
                      plan_slug: plan.slug,
                      billing_cycle: billingCycle,
                    })
                  }
                  className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-semibold text-white disabled:opacity-45"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {isCurrent
                    ? "Current Active Plan"
                    : busySlug === plan.slug
                      ? "Creating Order..."
                      : price === 0
                        ? "Switch to Free"
                        : `Select ${plan.tier_name}`}
                </button>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Revenue Add-ons for Companies & Colleges */}
      {data.available_addons.length > 0 && (
        <SectionCard
          title={
            role === "company"
              ? "Paid Opportunity Boosts & Sponsored Challenges"
              : "Institutional Analytics Add-Ons"
          }
          subtitle={
            role === "company"
              ? "Every promoted listing or Problem Exchange challenge carries a clear Featured or Sponsored label"
              : "Expand placement benchmarking and reporting packages for your campus"
          }
        >
          {role === "company" && opportunities.length > 0 && (
            <div className="mb-4 max-w-md">
              <label className="mb-1 block text-xs font-medium">
                Target Opportunity or Problem Challenge
              </label>
              <select
                aria-label="Target listing to promote"
                className="ce-input-ctrl"
                value={selectedOppId}
                onChange={(e) => setSelectedOppId(e.target.value)}
              >
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({o.opportunity_type})
                    {o.is_sponsored ? " — Already Sponsored" : o.is_featured ? " — Already Featured" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {data.available_addons.map((addon) => (
              <div
                key={addon.key}
                className="flex flex-col justify-between rounded-xl border border-current/12 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <Sparkles className="h-4 w-4 text-[#0d7480]" />
                      {addon.title}
                    </h4>
                    {addon.sponsorship_label && (
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Label: {addon.sponsorship_label}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs opacity-75">{addon.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="font-mono text-base font-bold">
                    {inr(addon.price_inr)}{" "}
                    <span className="font-sans text-xs font-normal opacity-65">
                      / {addon.duration_days}d + GST
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={
                      busySlug === addon.key ||
                      (role === "company" && !selectedOppId)
                    }
                    onClick={() =>
                      void startOrder({
                        purpose:
                          addon.key === "college_analytics_pack"
                            ? "analytics_addon"
                            : addon.key,
                        opportunity_id:
                          role === "company" ? selectedOppId : undefined,
                      })
                    }
                    className="rounded-full bg-[#1f3038] px-4 py-2 text-xs font-semibold text-white disabled:opacity-45 dark:bg-[#0d7480]"
                  >
                    Purchase Add-On
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Payment History & Invoices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Payment History"
          subtitle="Verified server orders (no card or bank credentials stored)"
        >
          {data.orders.length === 0 ? (
            <EmptyState
              title="No payment transactions yet"
              description="Sandbox or live orders created from checkout appear here with verification status."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-xs">
                <thead>
                  <tr className="border-b border-current/12 uppercase opacity-60">
                    <th className="py-2 pr-3">Order</th>
                    <th className="py-2 pr-3">Total (incl. GST)</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-current/8">
                  {data.orders.map((ord) => (
                    <tr key={ord.order_id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{ord.description}</div>
                        <div className="font-mono text-[10px] opacity-60">
                          {ord.order_id} {ord.is_sandbox ? "· SANDBOX" : ""}
                        </div>
                        {ord.failure_reason && (
                          <div className="mt-0.5 text-[10px] text-red-600">
                            {ord.failure_reason}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold">
                        {inr(ord.total_inr)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusBadge status={ord.status} />
                      </td>
                      <td className="py-2.5">
                        {ord.provider_signature_verified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" /> HMAC OK
                          </span>
                        ) : (
                          <span className="opacity-55">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Invoices & Refunds"
          subtitle="Downloadable GST-ready invoices and refund status tracking"
        >
          {data.invoices.length === 0 ? (
            <EmptyState
              title="No invoices issued yet"
              description="Verified transactions automatically generate sequential GST invoice records."
            />
          ) : (
            <div className="space-y-3">
              {data.invoices.map((inv) => {
                const refund = data.refunds.find((r) => r.order_id === inv.order_id);
                return (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/12 p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold">
                        {inv.invoice_number}{" "}
                        {inv.is_sandbox && (
                          <span className="ml-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                            Sandbox Receipt
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 opacity-70">{inv.line_item}</div>
                      <div className="mt-0.5 font-mono opacity-65">
                        {inr(inv.subtotal_inr)} + {inr(inv.gst_inr)} GST ={" "}
                        <strong>{inr(inv.total_inr)}</strong>
                      </div>
                      {refund && (
                        <div className="mt-1 text-[11px] text-amber-700">
                          Refund {refund.refund_id}: {refund.status} ({inr(refund.amount_inr)})
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={inv.status} />
                      <a
                        href={`/api/billing/invoices/${inv.id}?format=html`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 font-medium hover:border-[#0d7480]"
                      >
                        <Download className="h-3 w-3" /> Receipt
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Secure Server Order Verification Modal */}
      <ModalDialog
        open={Boolean(checkout)}
        title="Verify Razorpay Checkout Order"
        onClose={() => {
          setCheckout(null);
          setCheckoutMsg(null);
        }}
      >
        {checkout && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-current/12 bg-black/[0.02] p-4 dark:bg-white/[0.03]">
              <div className="font-semibold">{checkout.order.description}</div>
              <div className="mt-1 font-mono text-[11px] opacity-65">
                Order ID: {checkout.order.order_id}
              </div>
              <div className="mt-3 space-y-1 border-t border-current/10 pt-2">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono">{inr(checkout.order.subtotal_inr)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST ({checkout.order.gst_rate_pct}%)</span>
                  <span className="font-mono">{inr(checkout.order.gst_inr)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold">
                  <span>Total Payable</span>
                  <span className="font-mono">{inr(checkout.order.total_inr)}</span>
                </div>
              </div>
            </div>

            {checkoutMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-red-700">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{checkoutMsg}</span>
              </div>
            )}

            {checkout.sandbox_checkout_preview ? (
              <div className="space-y-2.5">
                <p className="opacity-75">
                  <strong>Sandbox Test Mode:</strong> No real money is charged.
                  Use the controls below to exercise server HMAC verification,
                  tampered signature rejection, and failure handling.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() =>
                      void verifyCheckout(
                        checkout.sandbox_checkout_preview!.razorpay_payment_id,
                        checkout.sandbox_checkout_preview!.razorpay_signature
                      )
                    }
                    className="rounded-full bg-[#0d7480] px-4 py-2 font-semibold text-white disabled:opacity-50"
                  >
                    Simulate Verified Payment
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() =>
                      void verifyCheckout(
                        checkout.sandbox_checkout_preview!.razorpay_payment_id,
                        "tampered_invalid_signature_hex"
                      )
                    }
                    className="rounded-full border border-red-500/40 px-4 py-2 font-medium text-red-700"
                  >
                    Test Tampered Signature
                  </button>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => void failCheckout()}
                    className="rounded-full border border-current/25 px-4 py-2 font-medium"
                  >
                    Simulate Payment Failure
                  </button>
                </div>
              </div>
            ) : (
              <p className="opacity-80">
                Razorpay key configured ({checkout.razorpay_key_id}). Complete
                checkout through the Razorpay SDK modal and pass the returned
                payment reference and signature to <code>/api/billing/verify</code>.
              </p>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
