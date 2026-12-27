import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { getBillingProviderConfig } from "@/lib/server/billing";
import { loadServerDb } from "@/lib/server/store";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const cfg = getBillingProviderConfig();
  const subscription =
    db.billingSubscriptions.find((s) => s.user_id === auth.user.id) || null;
  const currentPlan = subscription
    ? db.pricingPlans.find((p) => p.slug === subscription.plan_slug) || null
    : db.pricingPlans.find(
        (p) => p.audience === auth.user.role && p.monthly_price_inr === 0
      ) || null;

  const orders = db.paymentOrders
    .filter((o) => auth.user.role === "admin" || o.user_id === auth.user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const invoices = db.invoices
    .filter((i) => auth.user.role === "admin" || i.user_id === auth.user.id)
    .sort((a, b) => b.issued_at.localeCompare(a.issued_at));

  const userOrderIds = new Set(orders.map((o) => o.order_id));
  const refunds = db.refunds.filter(
    (r) => auth.user.role === "admin" || userOrderIds.has(r.order_id)
  );

  const audiencePlans = db.pricingPlans
    .filter((p) => p.is_active && (auth.user.role === "admin" || p.audience === auth.user.role))
    .sort((a, b) => a.sort_order - b.sort_order);

  const audienceAddons = db.billingAddons.filter(
    (a) => a.is_active && (auth.user.role === "admin" || a.audience === auth.user.role)
  );

  return NextResponse.json({
    subscription,
    current_plan: currentPlan,
    available_plans: audiencePlans,
    available_addons: audienceAddons,
    orders,
    invoices,
    refunds,
    gst_rate_pct: cfg.gstRatePct,
    live_payments_enabled: cfg.livePaymentsEnabled,
    provider_mode: cfg.providerMode,
    razorpay_key_id: cfg.keyId,
  });
}
