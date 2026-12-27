import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingCancelSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingCancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid cancellation request." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const sub = db.billingSubscriptions.find(
    (s) => s.id === parsed.data.subscription_id
  );
  if (!sub) {
    return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
  }
  if (auth.user.role !== "admin" && sub.user_id !== auth.user.id) {
    return NextResponse.json(
      { error: "Forbidden: cannot cancel another account's subscription." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  const updated = {
    ...sub,
    status: parsed.data.immediate ? ("cancelled" as const) : sub.status,
    cancel_at_period_end: !parsed.data.immediate,
    updated_at: nowIso,
  };

  persistServerDb({
    ...db,
    billingSubscriptions: db.billingSubscriptions.map((s) =>
      s.id === sub.id ? updated : s
    ),
    subscriptions: db.subscriptions.map((s) =>
      s.org_name === sub.org_name && parsed.data.immediate
        ? { ...s, status: "cancelled" as const }
        : s
    ),
  });

  appendAuditLog(
    req,
    auth.user,
    parsed.data.immediate ? "SUBSCRIPTION_CANCELLED_IMMEDIATE" : "SUBSCRIPTION_CANCEL_SCHEDULED",
    "billing_subscription",
    sub.id,
    parsed.data.immediate
      ? `Cancelled ${sub.plan_tier} subscription immediately.`
      : `Scheduled ${sub.plan_tier} subscription cancellation at period end (${sub.renewal_date}).`
  );
  metric("billing.subscription_cancelled", 1, { immediate: String(parsed.data.immediate) });
  return NextResponse.json({ subscription: updated });
}
