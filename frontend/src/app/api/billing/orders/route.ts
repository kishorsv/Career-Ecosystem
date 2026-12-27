import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import {
  addPeriodIso,
  computeOrderAmounts,
  createProviderOrder,
  getBillingProviderConfig,
  signRazorpayPayment,
} from "@/lib/server/billing";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingOrderCreateSchema } from "@/lib/server/validation";
import type { BillingSubscription, PaymentOrder } from "@/lib/types";

export async function POST(req: Request) {
  const startedAt = performance.now();
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`billing-order:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    metric("billing.order_created", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many checkout attempts. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const auth = await requireRole(req, ["student", "company", "college"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingOrderCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid billing order request." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const cfg = getBillingProviderConfig();
  const d = parsed.data;
  const idempotencyKey =
    d.idempotency_key || `idem_${auth.user.id}_${crypto.randomBytes(6).toString("hex")}`;

  // Idempotency return for duplicate order submit retries
  const existingIdem = db.paymentOrders.find((o) => o.idempotency_key === idempotencyKey);
  if (existingIdem) {
    return NextResponse.json({
      order: existingIdem,
      duplicate_prevented: true,
      provider_mode: cfg.providerMode,
      razorpay_key_id: cfg.keyId,
    });
  }

  const customerName =
    auth.user.role === "company"
      ? db.companies.find((c) => c.user_id === auth.user.id)?.company_name || auth.user.full_name
      : auth.user.role === "college"
        ? db.colleges.find((c) => c.user_id === auth.user.id)?.institution_name || auth.user.full_name
        : auth.user.full_name;

  let subtotalInr = 0;
  let description = "";
  let planSlug: string | undefined;
  let addonKey: PaymentOrder["addon_key"];
  let targetOpportunityId: string | undefined;

  if (d.purpose === "subscription") {
    if (!d.plan_slug) {
      return NextResponse.json(
        { error: "plan_slug is required for subscription checkout." },
        { status: 422 }
      );
    }
    const plan = db.pricingPlans.find((p) => p.slug === d.plan_slug && p.is_active);
    if (!plan) {
      return NextResponse.json({ error: "Selected pricing plan was not found." }, { status: 404 });
    }
    if (plan.audience !== auth.user.role) {
      return NextResponse.json(
        { error: `Forbidden: ${auth.user.role} accounts cannot subscribe to ${plan.audience} plans.` },
        { status: 403 }
      );
    }

    subtotalInr = d.billing_cycle === "annual" ? plan.annual_price_inr : plan.monthly_price_inr;
    planSlug = plan.slug;
    description = `${plan.tier_name} (${plan.audience}) — ${d.billing_cycle} plan`;

    // Free plan or downgrade to free applies immediately without payment gateway order
    if (subtotalInr === 0) {
      const nowIso = new Date().toISOString();
      const endIso = addPeriodIso(nowIso, d.billing_cycle);
      const existingSub = db.billingSubscriptions.find((s) => s.user_id === auth.user.id);
      const freeSub: BillingSubscription = {
        id: existingSub?.id || `bsub-${Date.now()}`,
        user_id: auth.user.id,
        org_name: customerName,
        customer_type: auth.user.role,
        plan_slug: plan.slug,
        plan_tier: plan.tier_name,
        billing_cycle: d.billing_cycle,
        amount_inr: 0,
        status: "active",
        cancel_at_period_end: false,
        current_period_start: nowIso,
        current_period_end: endIso,
        renewal_date: endIso.slice(0, 10),
        provider: "razorpay_sandbox",
        is_demo_record: false,
        created_at: existingSub?.created_at || nowIso,
        updated_at: nowIso,
      };
      persistServerDb({
        ...db,
        billingSubscriptions: existingSub
          ? db.billingSubscriptions.map((s) => (s.id === existingSub.id ? freeSub : s))
          : [freeSub, ...db.billingSubscriptions],
      });
      metric("billing.order_created", 1, { outcome: "free_switch", role: auth.user.role });
      return NextResponse.json({
        subscription: freeSub,
        free_plan_activated: true,
        provider_mode: cfg.providerMode,
      });
    }
  } else {
    const mapKey =
      d.purpose === "analytics_addon" ? "college_analytics_pack" : d.purpose;
    const addon = db.billingAddons.find((a) => a.key === mapKey && a.is_active);
    if (!addon) {
      return NextResponse.json({ error: "Selected add-on package unavailable." }, { status: 404 });
    }
    if (addon.audience !== auth.user.role) {
      return NextResponse.json(
        { error: `Forbidden: ${addon.title} is restricted to ${addon.audience} accounts.` },
        { status: 403 }
      );
    }
    if (d.purpose === "featured_listing" || d.purpose === "sponsored_challenge") {
      if (!d.opportunity_id) {
        return NextResponse.json(
          { error: "opportunity_id is required to boost or sponsor a listing." },
          { status: 422 }
        );
      }
      const comp = db.companies.find((c) => c.user_id === auth.user.id);
      const opp = db.opportunities.find((o) => o.id === d.opportunity_id);
      if (!opp || !comp || opp.company_id !== comp.id) {
        return NextResponse.json(
          { error: "Opportunity not found or not owned by your company." },
          { status: 403 }
        );
      }
      targetOpportunityId = opp.id;
      description = `${addon.title}: ${opp.title}`;
    } else {
      description = `${addon.title} (${customerName})`;
    }
    subtotalInr = addon.price_inr;
    addonKey = addon.key;
  }

  // Strictly compute GST + paise on server from database prices
  const amounts = computeOrderAmounts(subtotalInr, cfg.gstRatePct);

  let providerOrder: { orderId: string; provider: "razorpay" | "razorpay_sandbox"; isSandbox: boolean };
  try {
    providerOrder = await createProviderOrder({
      amountPaise: amounts.amount_paise,
      currency: "INR",
      receipt: idempotencyKey,
      notes: {
        user_id: auth.user.id,
        customer_type: auth.user.role,
        purpose: d.purpose,
        plan_slug: planSlug || "",
      },
    });
  } catch (err) {
    metric("billing.order_created", 1, { outcome: "provider_error" });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment provider unreachable." },
      { status: 502 }
    );
  }

  const order: PaymentOrder = {
    id: `ord-${Date.now()}`,
    order_id: providerOrder.orderId,
    idempotency_key: idempotencyKey,
    user_id: auth.user.id,
    customer_name: customerName,
    customer_type: auth.user.role,
    purpose: d.purpose,
    plan_slug: planSlug,
    addon_key: addonKey,
    opportunity_id: targetOpportunityId,
    billing_cycle: d.purpose === "subscription" ? d.billing_cycle : undefined,
    description,
    subtotal_inr: amounts.subtotal_inr,
    gst_rate_pct: amounts.gst_rate_pct,
    gst_inr: amounts.gst_inr,
    total_inr: amounts.total_inr,
    amount_paise: amounts.amount_paise,
    currency: "INR",
    status: "created",
    provider: providerOrder.provider,
    provider_signature_verified: false,
    is_sandbox: providerOrder.isSandbox,
    created_at: new Date().toISOString(),
  };

  persistServerDb({
    ...db,
    paymentOrders: [order, ...db.paymentOrders],
  });

  appendAuditLog(
    req,
    auth.user,
    "BILLING_ORDER_CREATED",
    "payment_order",
    order.order_id,
    `Created ${order.is_sandbox ? "sandbox" : "live"} order for ${order.description} (₹${order.total_inr} incl. GST).`
  );

  metric("billing.order_created", 1, {
    outcome: "success",
    purpose: d.purpose,
    sandbox: String(order.is_sandbox),
  });
  metric("billing.order_duration_ms", Math.round(performance.now() - startedAt), {
    purpose: d.purpose,
  });

  // In local sandbox mode ONLY (never live/test Razorpay), return a single-order signed test token
  // so developers can test HMAC verification without exposing any signing secret to the client.
  const sandboxCheckoutPreview =
    cfg.providerMode === "razorpay_sandbox_local" && order.is_sandbox
      ? (() => {
          const fakePaymentId = `pay_sbx_${crypto.randomBytes(6).toString("hex")}`;
          return {
            razorpay_payment_id: fakePaymentId,
            razorpay_signature: signRazorpayPayment(order.order_id, fakePaymentId),
          };
        })()
      : null;

  return NextResponse.json(
    {
      order,
      provider_mode: cfg.providerMode,
      razorpay_key_id: cfg.keyId,
      live_payments_enabled: cfg.livePaymentsEnabled,
      sandbox_checkout_preview: sandboxCheckoutPreview,
    },
    { status: 201 }
  );
}
