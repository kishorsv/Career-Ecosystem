import { NextResponse } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { computeAdminRevenueMetrics } from "@/lib/server/billing";
import { loadServerDb } from "@/lib/server/store";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  const db = loadServerDb();
  const metrics = computeAdminRevenueMetrics(db);

  return NextResponse.json({
    metrics,
    pricing_plans: db.pricingPlans.sort((a, b) =>
      a.audience.localeCompare(b.audience) || a.sort_order - b.sort_order
    ),
    billing_addons: db.billingAddons,
    subscriptions: db.billingSubscriptions.sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at)
    ),
    orders: db.paymentOrders.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    invoices: db.invoices.sort((a, b) => b.issued_at.localeCompare(a.issued_at)),
    refunds: db.refunds.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    webhook_events: db.webhookEvents.slice(0, 50),
  });
}
