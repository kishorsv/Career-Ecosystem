import crypto from "node:crypto";
import type { ServerDatabaseState } from "@/lib/server/store";
import type {
  AdminRevenueMetrics,
  BillingSubscription,
  InvoiceRecord,
  PaymentOrder,
  PlanAudience,
  PricingPlan,
} from "@/lib/types";

export interface BillingProviderConfig {
  providerMode: "razorpay_live" | "razorpay_test" | "razorpay_sandbox_local";
  livePaymentsEnabled: boolean;
  keyId: string | null;
  keySecret: string | null;
  webhookSecret: string | null;
  gstRatePct: number;
  isSandbox: boolean;
}

const LOCAL_SANDBOX_FALLBACK_KEY = crypto
  .createHash("sha256")
  .update(
    `${process.env.SESSION_COOKIE_SECRET || "career-ecosystem-local-dev-billing"}-sandbox-hmac`
  )
  .digest("hex");

const LOCAL_WEBHOOK_FALLBACK_KEY = crypto
  .createHash("sha256")
  .update(
    `${process.env.SESSION_COOKIE_SECRET || "career-ecosystem-local-dev-billing"}-webhook-hmac`
  )
  .digest("hex");

export function getBillingProviderConfig(): BillingProviderConfig {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || null;
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || null;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null;
  const requestedMode = (process.env.RAZORPAY_MODE || "sandbox_local").trim().toLowerCase();
  const livePaymentsEnabled = process.env.LIVE_PAYMENTS_ENABLED === "true";
  const parsedGst = Number(process.env.GST_RATE_PCT ?? 18);
  const gstRatePct = Number.isFinite(parsedGst) && parsedGst >= 0 && parsedGst <= 28 ? Math.round(parsedGst) : 18;

  if (
    livePaymentsEnabled &&
    keyId &&
    keyId.startsWith("rzp_live_") &&
    keySecret &&
    requestedMode === "live"
  ) {
    return {
      providerMode: "razorpay_live",
      livePaymentsEnabled: true,
      keyId,
      keySecret,
      webhookSecret,
      gstRatePct,
      isSandbox: false,
    };
  }

  if (keyId && keyId.startsWith("rzp_test_") && keySecret && requestedMode === "test") {
    return {
      providerMode: "razorpay_test",
      livePaymentsEnabled: false,
      keyId,
      keySecret,
      webhookSecret,
      gstRatePct,
      isSandbox: true,
    };
  }

  return {
    providerMode: "razorpay_sandbox_local",
    livePaymentsEnabled: false,
    keyId: keyId || "rzp_sandbox_local_demo",
    keySecret: null,
    webhookSecret: webhookSecret || null,
    gstRatePct,
    isSandbox: true,
  };
}

function getEffectiveSigningSecret(cfg: BillingProviderConfig): string {
  if (cfg.keySecret) return cfg.keySecret;
  return LOCAL_SANDBOX_FALLBACK_KEY;
}

export function getEffectiveWebhookSecret(cfg: BillingProviderConfig): string {
  if (cfg.webhookSecret) return cfg.webhookSecret;
  return LOCAL_WEBHOOK_FALLBACK_KEY;
}

export function computeOrderAmounts(subtotalInr: number, gstRatePct: number) {
  const safeSubtotal = Math.max(0, Math.round(subtotalInr));
  const gstInr = safeSubtotal === 0 ? 0 : Math.round((safeSubtotal * gstRatePct) / 100);
  const totalInr = safeSubtotal + gstInr;
  return {
    subtotal_inr: safeSubtotal,
    gst_rate_pct: gstRatePct,
    gst_inr: gstInr,
    total_inr: totalInr,
    amount_paise: totalInr * 100,
  };
}

export function signRazorpayPayment(orderId: string, paymentId: string): string {
  const cfg = getBillingProviderConfig();
  return crypto
    .createHmac("sha256", getEffectiveSigningSecret(cfg))
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function safeHexEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a.trim().toLowerCase(), "utf8");
  const bufB = Buffer.from(b.trim().toLowerCase(), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const expected = signRazorpayPayment(orderId, paymentId);
  return safeHexEqual(expected, signature);
}

export function signRazorpayWebhookPayload(rawBody: string): string {
  const cfg = getBillingProviderConfig();
  return crypto
    .createHmac("sha256", getEffectiveWebhookSecret(cfg))
    .update(rawBody)
    .digest("hex");
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const expected = signRazorpayWebhookPayload(rawBody);
  return safeHexEqual(expected, signatureHeader);
}

export async function createProviderOrder(params: {
  amountPaise: number;
  currency: "INR";
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ orderId: string; provider: "razorpay" | "razorpay_sandbox"; isSandbox: boolean }> {
  const cfg = getBillingProviderConfig();

  if (
    (cfg.providerMode === "razorpay_live" || cfg.providerMode === "razorpay_test") &&
    cfg.keyId &&
    cfg.keySecret
  ) {
    const basic = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64");
    const resp = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        authorization: `Basic ${basic}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: params.currency,
        receipt: params.receipt.slice(0, 40),
        notes: params.notes,
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Razorpay order creation failed (${resp.status}): ${errText.slice(0, 200)}`);
    }
    const created = (await resp.json()) as { id: string };
    return {
      orderId: created.id,
      provider: "razorpay",
      isSandbox: cfg.isSandbox,
    };
  }

  return {
    orderId: `order_sbx_${crypto.randomBytes(8).toString("hex")}`,
    provider: "razorpay_sandbox",
    isSandbox: true,
  };
}

export function addPeriodIso(baseIso: string, cycle: "monthly" | "annual"): string {
  const d = new Date(baseIso);
  d.setUTCDate(d.getUTCDate() + (cycle === "annual" ? 365 : 30));
  return d.toISOString();
}

export function buildInvoiceNumber(db: ServerDatabaseState): string {
  const year = new Date().getUTCFullYear();
  const nextSeq = db.invoices.length + 1;
  return `CE-INV-${year}-${String(nextSeq).padStart(4, "0")}`;
}

export function findActiveSubscription(
  db: ServerDatabaseState,
  userId: string
): BillingSubscription | undefined {
  return db.billingSubscriptions.find((s) => s.user_id === userId);
}

export function getUserHourlyAiLimit(db: ServerDatabaseState, userId: string): number {
  const freePlan = db.pricingPlans.find((p) => p.slug === "student_free");
  const defaultLimit = freePlan?.limits.ai_mentor_hourly ?? Number(process.env.AI_RATE_LIMIT_PER_HOUR || 25);
  const sub = db.billingSubscriptions.find(
    (s) => s.user_id === userId && (s.status === "active" || s.status === "trialing")
  );
  if (!sub) return defaultLimit;
  const plan = db.pricingPlans.find((p) => p.slug === sub.plan_slug);
  return plan?.limits.ai_mentor_hourly ?? defaultLimit;
}

export function activatePaidOrder(
  db: ServerDatabaseState,
  orderId: string,
  paymentId: string,
  signatureVerified: boolean
): {
  nextDb: ServerDatabaseState;
  order: PaymentOrder | null;
  invoice: InvoiceRecord | null;
  subscription: BillingSubscription | null;
  alreadyProcessed: boolean;
  error?: string;
} {
  const existingOrder = db.paymentOrders.find((o) => o.order_id === orderId);
  if (!existingOrder) {
    return {
      nextDb: db,
      order: null,
      invoice: null,
      subscription: null,
      alreadyProcessed: false,
      error: "Payment order not found.",
    };
  }

  // Idempotency guard: never double-activate or double-invoice
  if (existingOrder.status === "paid") {
    const existingInv = db.invoices.find((i) => i.order_id === orderId) || null;
    const existingSub = db.billingSubscriptions.find((s) => s.user_id === existingOrder.user_id) || null;
    return {
      nextDb: db,
      order: existingOrder,
      invoice: existingInv,
      subscription: existingSub,
      alreadyProcessed: true,
    };
  }

  if (existingOrder.status === "refunded") {
    return {
      nextDb: db,
      order: existingOrder,
      invoice: null,
      subscription: null,
      alreadyProcessed: false,
      error: "Order has already been refunded and cannot be re-activated.",
    };
  }

  const nowIso = new Date().toISOString();
  const updatedOrder: PaymentOrder = {
    ...existingOrder,
    status: "paid",
    provider_payment_id: paymentId,
    provider_signature_verified: signatureVerified,
    failure_reason: undefined,
    paid_at: nowIso,
  };

  let nextSubs = db.billingSubscriptions;
  let nextLegacySubs = db.subscriptions;
  let nextOpps = db.opportunities;
  let activeSub: BillingSubscription | null = null;

  if (existingOrder.purpose === "subscription" && existingOrder.plan_slug) {
    const plan: PricingPlan | undefined = db.pricingPlans.find(
      (p) => p.slug === existingOrder.plan_slug
    );
    const cycle = existingOrder.billing_cycle || "monthly";
    const endIso = addPeriodIso(nowIso, cycle);
    const existingSub = db.billingSubscriptions.find(
      (s) => s.user_id === existingOrder.user_id
    );

    activeSub = {
      id: existingSub?.id || `bsub-${Date.now()}`,
      user_id: existingOrder.user_id,
      org_id: existingSub?.org_id,
      org_name: existingOrder.customer_name,
      customer_type: existingOrder.customer_type,
      plan_slug: existingOrder.plan_slug,
      plan_tier: plan?.tier_name || existingOrder.plan_slug,
      billing_cycle: cycle,
      amount_inr: existingOrder.subtotal_inr,
      status: "active",
      cancel_at_period_end: false,
      current_period_start: nowIso,
      current_period_end: endIso,
      renewal_date: endIso.slice(0, 10),
      provider: existingOrder.provider,
      provider_subscription_id: existingSub?.provider_subscription_id || `sub_${orderId}`,
      is_demo_record: false,
      created_at: existingSub?.created_at || nowIso,
      updated_at: nowIso,
    };

    nextSubs = existingSub
      ? db.billingSubscriptions.map((s) => (s.id === existingSub.id ? activeSub! : s))
      : [activeSub, ...db.billingSubscriptions];

    if (existingOrder.customer_type === "company" || existingOrder.customer_type === "college") {
      const legacyIdx = db.subscriptions.findIndex(
        (s) => s.org_name === existingOrder.customer_name
      );
      const legacyRow = {
        id: legacyIdx >= 0 ? db.subscriptions[legacyIdx].id : `sub-${Date.now()}`,
        org_name: existingOrder.customer_name,
        org_type: existingOrder.customer_type,
        plan_tier: plan?.tier_name || "Growth",
        billing_cycle: cycle,
        amount_inr: existingOrder.subtotal_inr,
        status: "active" as const,
        renewal_date: endIso.slice(0, 10),
      };
      nextLegacySubs =
        legacyIdx >= 0
          ? db.subscriptions.map((s, idx) => (idx === legacyIdx ? legacyRow : s))
          : [legacyRow, ...db.subscriptions];
    }
  } else if (
    (existingOrder.purpose === "featured_listing" ||
      existingOrder.purpose === "sponsored_challenge") &&
    existingOrder.opportunity_id
  ) {
    const expiry = addPeriodIso(nowIso, "monthly");
    const isSponsored = existingOrder.purpose === "sponsored_challenge";
    nextOpps = db.opportunities.map((o) =>
      o.id === existingOrder.opportunity_id
        ? {
            ...o,
            is_featured: true,
            is_sponsored: isSponsored ? true : o.is_sponsored,
            sponsorship_label: isSponsored ? "Sponsored" : "Featured",
            listing_fee_inr: existingOrder.subtotal_inr,
            boost_expires_at: expiry,
          }
        : o
    );
  }

  const invoice: InvoiceRecord = {
    id: `inv-${Date.now()}`,
    invoice_number: buildInvoiceNumber(db),
    order_id: existingOrder.order_id,
    user_id: existingOrder.user_id,
    customer_name: existingOrder.customer_name,
    customer_type: existingOrder.customer_type,
    line_item: existingOrder.description,
    subtotal_inr: existingOrder.subtotal_inr,
    gst_rate_pct: existingOrder.gst_rate_pct,
    gst_inr: existingOrder.gst_inr,
    total_inr: existingOrder.total_inr,
    currency: "INR",
    status: "paid",
    is_sandbox: existingOrder.is_sandbox,
    issued_at: nowIso,
  };

  const nextDb: ServerDatabaseState = {
    ...db,
    paymentOrders: db.paymentOrders.map((o) =>
      o.order_id === orderId ? updatedOrder : o
    ),
    billingSubscriptions: nextSubs,
    subscriptions: nextLegacySubs,
    opportunities: nextOpps,
    invoices: [invoice, ...db.invoices],
    notifications: [
      {
        id: `not-pay-${Date.now()}`,
        user_id: existingOrder.user_id,
        title: `Payment verified: ${existingOrder.description}`,
        message: `${
          existingOrder.is_sandbox ? "[Sandbox] " : ""
        }Invoice ${invoice.invoice_number} issued for ₹${invoice.total_inr.toLocaleString("en-IN")} (incl. GST).`,
        category: "system",
        is_read: false,
        created_at: nowIso,
      },
      ...db.notifications,
    ],
  };

  return {
    nextDb,
    order: updatedOrder,
    invoice,
    subscription: activeSub,
    alreadyProcessed: false,
  };
}

export function computeAdminRevenueMetrics(db: ServerDatabaseState): AdminRevenueMetrics {
  const cfg = getBillingProviderConfig();

  const verifiedLiveOrders = db.paymentOrders.filter(
    (o) => !o.is_sandbox && o.status === "paid"
  );
  const sandboxPaidOrders = db.paymentOrders.filter(
    (o) => o.is_sandbox && (o.status === "paid" || o.status === "refunded")
  );
  const failedOrders = db.paymentOrders.filter((o) => o.status === "failed");

  const verifiedLiveRevenueInr = verifiedLiveOrders.reduce((s, o) => s + o.total_inr, 0);
  const sandboxRevenueInr = sandboxPaidOrders.reduce((s, o) => s + o.total_inr, 0);
  const refundedAmountInr = db.refunds
    .filter((r) => r.status === "processed")
    .reduce((s, r) => s + r.amount_inr, 0);

  // MRR computed strictly from active non-demo billing subscriptions
  const activeRealSubs = db.billingSubscriptions.filter(
    (s) => s.status === "active" && !s.is_demo_record
  );
  const mrrInr = Math.round(
    activeRealSubs.reduce(
      (sum, s) => sum + (s.billing_cycle === "annual" ? s.amount_inr / 12 : s.amount_inr),
      0
    )
  );

  const distMap = new Map<
    string,
    { plan: string; audience: PlanAudience; count: number; mrr_inr: number }
  >();
  for (const s of db.billingSubscriptions) {
    if (s.status === "cancelled" || s.status === "expired") continue;
    const key = s.plan_slug;
    const cur = distMap.get(key) || {
      plan: `${s.customer_type.charAt(0).toUpperCase() + s.customer_type.slice(1)} · ${s.plan_tier}`,
      audience: s.customer_type,
      count: 0,
      mrr_inr: 0,
    };
    cur.count += 1;
    if (!s.is_demo_record && s.status === "active") {
      cur.mrr_inr += Math.round(
        s.billing_cycle === "annual" ? s.amount_inr / 12 : s.amount_inr
      );
    }
    distMap.set(key, cur);
  }

  const growthMap = new Map<string, { month: string; customers: number; verified_orders: number }>();
  for (const s of db.billingSubscriptions) {
    const month = s.created_at.slice(0, 7) || "2026-12";
    const row = growthMap.get(month) || { month, customers: 0, verified_orders: 0 };
    row.customers += 1;
    growthMap.set(month, row);
  }
  for (const o of db.paymentOrders) {
    if (o.status !== "paid" && o.status !== "refunded") continue;
    const month = (o.paid_at || o.created_at).slice(0, 7);
    const row = growthMap.get(month) || { month, customers: 0, verified_orders: 0 };
    row.verified_orders += 1;
    growthMap.set(month, row);
  }

  return {
    verified_live_revenue_inr: verifiedLiveRevenueInr,
    sandbox_revenue_inr: sandboxRevenueInr,
    refunded_amount_inr: refundedAmountInr,
    net_verified_inr: Math.max(0, verifiedLiveRevenueInr - refundedAmountInr),
    mrr_inr: mrrInr,
    active_subscriptions: db.billingSubscriptions.filter((s) => s.status === "active").length,
    trialing_subscriptions: db.billingSubscriptions.filter((s) => s.status === "trialing").length,
    cancelled_subscriptions: db.billingSubscriptions.filter((s) => s.status === "cancelled").length,
    past_due_subscriptions: db.billingSubscriptions.filter((s) => s.status === "past_due").length,
    paid_orders_count: verifiedLiveOrders.length + db.paymentOrders.filter((o) => o.is_sandbox && o.status === "paid").length,
    failed_payments_count: failedOrders.length,
    refund_count: db.refunds.length,
    demo_seed_subscriptions_count: db.billingSubscriptions.filter((s) => s.is_demo_record).length,
    plan_distribution: Array.from(distMap.values()),
    customer_growth: Array.from(growthMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    ),
    live_payments_enabled: cfg.livePaymentsEnabled,
    provider_mode: cfg.providerMode,
  };
}
