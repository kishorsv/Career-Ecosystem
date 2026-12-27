"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RefreshCw, RotateCcw, Save, ShieldCheck } from "lucide-react";
import {
  ChartMount,
  EmptyState,
  ErrorBanner,
  LoadingState,
  SectionCard,
  StatCard,
  StatusBadge,
} from "@/components/dashboard/DashboardPrimitives";
import { apiRequest, getStoredSession, hasLiveServerSession } from "@/lib/api";
import type {
  AdminRevenueMetrics,
  BillingSubscription,
  PaymentOrder,
  PricingPlan,
  RefundRecord,
  WebhookEventRecord,
} from "@/lib/types";

interface AdminRevenueResponse {
  metrics: AdminRevenueMetrics;
  pricing_plans: PricingPlan[];
  subscriptions: BillingSubscription[];
  orders: PaymentOrder[];
  refunds: RefundRecord[];
  webhook_events: WebhookEventRecord[];
}

function inr(v: number) {
  return `₹${v.toLocaleString("en-IN")}`;
}

export function AdminRevenueAndPricingPanel({
  onFlash,
}: {
  onFlash: (msg: string) => void;
}) {
  const [data, setData] = useState<AdminRevenueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { monthly: string; annual: string; trial: string; active: boolean }>
  >({});
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState<Record<string, string>>({});

  const isLive = hasLiveServerSession(getStoredSession());

  const loadRevenue = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isLive) {
      setLoading(false);
      setError("Sign in as an authenticated Platform Admin at /login to load live database revenue analytics and pricing controls.");
      return;
    }
    const res = await apiRequest<AdminRevenueResponse>("/api/admin/revenue");
    setLoading(false);
    if (res.data) {
      setData(res.data);
      const map: typeof drafts = {};
      for (const p of res.data.pricing_plans) {
        map[p.slug] = {
          monthly: String(p.monthly_price_inr),
          annual: String(p.annual_price_inr),
          trial: String(p.trial_days),
          active: p.is_active,
        };
      }
      setDrafts(map);
    } else {
      setError(res.error || "Failed to load revenue analytics.");
    }
  }, [isLive]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadRevenue();
    });
  }, [loadRevenue]);

  const savePlan = async (plan: PricingPlan) => {
    const d = drafts[plan.slug];
    if (!d) return;
    setSavingSlug(plan.slug);
    const res = await apiRequest<{ plan: PricingPlan }>("/api/admin/pricing", {
      method: "PATCH",
      body: JSON.stringify({
        slug: plan.slug,
        monthly_price_inr: Math.max(0, Math.round(Number(d.monthly) || 0)),
        annual_price_inr: Math.max(0, Math.round(Number(d.annual) || 0)),
        trial_days: Math.max(0, Math.min(90, Math.round(Number(d.trial) || 0))),
        is_active: d.active,
      }),
    });
    setSavingSlug(null);
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onFlash(`Saved pricing for ${plan.audience} · ${plan.tier_name}.`);
    void loadRevenue();
  };

  const issueRefund = async (order: PaymentOrder) => {
    const reason = (refundReason[order.order_id] || "").trim() || "Admin-initiated refund.";
    const res = await apiRequest<{ refund: RefundRecord }>("/api/billing/refund", {
      method: "POST",
      body: JSON.stringify({
        order_id: order.order_id,
        reason,
      }),
    });
    if (res.error) {
      onFlash(res.error);
      return;
    }
    onFlash(`Refund ${res.data?.refund.refund_id || ""} processed for ${order.order_id}.`);
    void loadRevenue();
  };

  if (loading) return <LoadingState label="Computing database-backed revenue metrics..." />;
  if (error || !data) return <ErrorBanner message={error || "Revenue analytics unavailable."} onRetry={loadRevenue} />;

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-current/12 bg-[#0d7480]/[0.05] p-4 text-xs">
        <div>
          <span className="font-semibold">
            Provider Mode: {m.provider_mode} · Live Payments:{" "}
            {m.live_payments_enabled ? "ENABLED" : "DISABLED (Safe Sandbox)"}
          </span>
          <p className="mt-0.5 opacity-75">
            Metrics below are calculated strictly from database payment orders,
            subscriptions, and refunds. {m.demo_seed_subscriptions_count} seeded
            pilot subscription row(s) are excluded from live MRR and verified revenue totals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRevenue()}
          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-medium"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* Live Database KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Verified Live Revenue"
          value={inr(m.verified_live_revenue_inr)}
          helper={`Net after refunds: ${inr(m.net_verified_inr)}`}
        />
        <StatCard
          label="Sandbox Test Revenue"
          value={inr(m.sandbox_revenue_inr)}
          helper={`${m.paid_orders_count} verified paid order(s)`}
        />
        <StatCard
          label="MRR (Verified Active)"
          value={inr(m.mrr_inr)}
          helper={`${m.active_subscriptions} active · ${m.trialing_subscriptions} trialing`}
        />
        <StatCard
          label="Failures & Refunds"
          value={`${m.failed_payments_count} / ${m.refund_count}`}
          helper={`Refunded: ${inr(m.refunded_amount_inr)} · Cancelled: ${m.cancelled_subscriptions}`}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Plan Distribution"
          subtitle="Active and trialing subscriptions by audience and tier"
        >
          {m.plan_distribution.length === 0 ? (
            <EmptyState
              title="No active plans yet"
              description="Verified subscriptions will populate this breakdown automatically."
            />
          ) : (
            <ChartMount height={240}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={m.plan_distribution}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="plan" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d7480" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartMount>
          )}
        </SectionCard>

        <SectionCard
          title="Customer Growth & Verified Orders"
          subtitle="Database count by calendar month"
        >
          {m.customer_growth.length === 0 ? (
            <EmptyState
              title="No historical rows yet"
              description="Monthly subscription and verified order activity renders here."
            />
          ) : (
            <ChartMount height={240}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={m.customer_growth}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="customers"
                    stroke="#0d7480"
                    fill="#0d7480"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="verified_orders"
                    stroke="#1f3038"
                    fill="#1f3038"
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartMount>
          )}
        </SectionCard>
      </div>

      {/* Dynamic Pricing Manager */}
      <SectionCard
        title="Configurable Pricing Plans Manager"
        subtitle="Changes persist to the pricing catalog and take effect immediately on /pricing and checkout orders"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-current/12 uppercase opacity-60">
                <th className="py-2 pr-3">Audience / Tier</th>
                <th className="py-2 pr-3">Monthly (INR)</th>
                <th className="py-2 pr-3">Annual (INR)</th>
                <th className="py-2 pr-3">Trial Days</th>
                <th className="py-2 pr-3">Active</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-current/8">
              {data.pricing_plans.map((p) => {
                const d = drafts[p.slug];
                if (!d) return null;
                return (
                  <tr key={p.slug}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold capitalize">
                        {p.audience} · {p.tier_name}
                      </div>
                      <div className="font-mono text-[10px] opacity-55">{p.slug}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        aria-label={`${p.slug} monthly price INR`}
                        className="ce-input-ctrl w-28 font-mono text-xs"
                        value={d.monthly}
                        onChange={(e) =>
                          setDrafts({ ...drafts, [p.slug]: { ...d, monthly: e.target.value } })
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        aria-label={`${p.slug} annual price INR`}
                        className="ce-input-ctrl w-32 font-mono text-xs"
                        value={d.annual}
                        onChange={(e) =>
                          setDrafts({ ...drafts, [p.slug]: { ...d, annual: e.target.value } })
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        max={90}
                        aria-label={`${p.slug} trial days`}
                        className="ce-input-ctrl w-20 font-mono text-xs"
                        value={d.trial}
                        onChange={(e) =>
                          setDrafts({ ...drafts, [p.slug]: { ...d, trial: e.target.value } })
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <input
                        type="checkbox"
                        aria-label={`${p.slug} active`}
                        checked={d.active}
                        onChange={(e) =>
                          setDrafts({ ...drafts, [p.slug]: { ...d, active: e.target.checked } })
                        }
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={savingSlug === p.slug}
                        onClick={() => void savePlan(p)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#0d7480] px-3 py-1.5 font-semibold text-white disabled:opacity-45"
                      >
                        <Save className="h-3 w-3" /> Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Orders & Refunds + Webhook Deduplication Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Payment Orders & Refund Actions"
          subtitle="Verified paid, failed, and refunded transactions"
        >
          {data.orders.length === 0 ? (
            <EmptyState
              title="No transactions recorded"
              description="Sandbox or live orders will appear here with refund actions."
            />
          ) : (
            <div className="space-y-3">
              {data.orders.map((ord) => (
                <div key={ord.order_id} className="rounded-xl border border-current/12 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{ord.customer_name}</span>{" "}
                      <span className="opacity-65">({ord.customer_type})</span>
                      <div className="opacity-75">{ord.description}</div>
                      <div className="font-mono text-[10px] opacity-60">
                        {ord.order_id} · {inr(ord.total_inr)} {ord.is_sandbox ? "· SANDBOX" : ""}
                      </div>
                    </div>
                    <StatusBadge status={ord.status} />
                  </div>
                  {ord.status === "paid" && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <input
                        className="ce-input-ctrl flex-1 text-xs"
                        placeholder="Refund reason (required for audit log)"
                        value={refundReason[ord.order_id] || ""}
                        onChange={(e) =>
                          setRefundReason({
                            ...refundReason,
                            [ord.order_id]: e.target.value,
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => void issueRefund(ord)}
                        className="inline-flex items-center gap-1 rounded-full border border-red-500/40 px-3 py-1.5 font-medium text-red-700"
                      >
                        <RotateCcw className="h-3 w-3" /> Refund
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Webhook Signature & Deduplication Log"
          subtitle="Verified Razorpay webhook events processed without duplicate execution"
        >
          {data.webhook_events.length === 0 ? (
            <EmptyState
              title="No webhook deliveries yet"
              description="Verified events arriving at /api/billing/webhooks/razorpay appear here."
            />
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.webhook_events.map((ev) => (
                <div key={ev.event_id} className="rounded-xl border border-current/12 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      {ev.event_type}
                    </span>
                    <span className="font-mono text-[10px] opacity-60">{ev.event_id}</span>
                  </div>
                  <p className="mt-1 opacity-75">{ev.payload_summary}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
