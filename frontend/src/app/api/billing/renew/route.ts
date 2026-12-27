import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import {
  activatePaidOrder,
  computeOrderAmounts,
  getBillingProviderConfig,
} from "@/lib/server/billing";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingRenewSchema } from "@/lib/server/validation";
import type { PaymentOrder } from "@/lib/types";

/**
 * Sandbox/Admin renewal processor simulating recurring billing success or past_due failure.
 */
export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingRenewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid renewal payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const cfg = getBillingProviderConfig();
  if (cfg.livePaymentsEnabled && auth.user.role !== "admin") {
    return NextResponse.json(
      { error: "Manual renewal simulation is disabled when live payments are active." },
      { status: 403 }
    );
  }

  const sub = db.billingSubscriptions.find(
    (s) => s.id === parsed.data.subscription_id
  );
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
  }
  if (auth.user.role !== "admin" && sub.user_id !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const plan = db.pricingPlans.find((p) => p.slug === sub.plan_slug);
  if (!plan || sub.amount_inr === 0) {
    return NextResponse.json(
      { error: "Only paid recurring plans require renewal." },
      { status: 400 }
    );
  }

  const amounts = computeOrderAmounts(sub.amount_inr, cfg.gstRatePct);
  const orderId = `order_ren_${crypto.randomBytes(6).toString("hex")}`;
  const nowIso = new Date().toISOString();

  const renewalOrder: PaymentOrder = {
    id: `ord-${Date.now()}`,
    order_id: orderId,
    idempotency_key: `renew_${sub.id}_${Date.now()}`,
    subscription_id: sub.id,
    user_id: sub.user_id,
    customer_name: sub.org_name,
    customer_type: sub.customer_type,
    purpose: "subscription",
    plan_slug: sub.plan_slug,
    billing_cycle: sub.billing_cycle,
    description: `Renewal: ${plan.tier_name} (${sub.billing_cycle})`,
    subtotal_inr: amounts.subtotal_inr,
    gst_rate_pct: amounts.gst_rate_pct,
    gst_inr: amounts.gst_inr,
    total_inr: amounts.total_inr,
    amount_paise: amounts.amount_paise,
    currency: "INR",
    status: parsed.data.simulate_outcome === "failed" ? "failed" : "created",
    provider: "razorpay_sandbox",
    provider_signature_verified: false,
    failure_reason:
      parsed.data.simulate_outcome === "failed"
        ? "Simulated renewal debit declined."
        : undefined,
    is_sandbox: true,
    created_at: nowIso,
  };

  if (parsed.data.simulate_outcome === "failed") {
    const pastDueSub = { ...sub, status: "past_due" as const, updated_at: nowIso };
    persistServerDb({
      ...db,
      paymentOrders: [renewalOrder, ...db.paymentOrders],
      billingSubscriptions: db.billingSubscriptions.map((s) =>
        s.id === sub.id ? pastDueSub : s
      ),
    });
    appendAuditLog(
      req,
      auth.user,
      "SUBSCRIPTION_RENEWAL_FAILED",
      "billing_subscription",
      sub.id,
      `Simulated renewal failed for ${sub.org_name}; marked past_due.`
    );
    metric("billing.subscription_renewed", 1, { outcome: "failed" });
    return NextResponse.json({
      ok: false,
      subscription: pastDueSub,
      order: renewalOrder,
    });
  }

  const withOrder = {
    ...db,
    paymentOrders: [renewalOrder, ...db.paymentOrders],
  };
  const payId = `pay_ren_${crypto.randomBytes(6).toString("hex")}`;
  const activated = activatePaidOrder(withOrder, orderId, payId, true);
  persistServerDb(activated.nextDb);
  appendAuditLog(
    req,
    auth.user,
    "SUBSCRIPTION_RENEWED",
    "billing_subscription",
    sub.id,
    `Renewed ${sub.plan_tier} (${sub.billing_cycle}) in sandbox mode.`
  );
  metric("billing.subscription_renewed", 1, { outcome: "paid" });
  return NextResponse.json({
    ok: true,
    subscription: activated.subscription,
    order: activated.order,
    invoice: activated.invoice,
  });
}
