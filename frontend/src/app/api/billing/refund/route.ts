import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingRefundSchema } from "@/lib/server/validation";
import type { RefundRecord } from "@/lib/types";

export async function POST(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingRefundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid refund payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const order = db.paymentOrders.find((o) => o.order_id === parsed.data.order_id);
  if (!order) {
    return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  }
  if (order.status === "refunded") {
    return NextResponse.json(
      { error: "This order has already been refunded." },
      { status: 409 }
    );
  }
  if (order.status !== "paid") {
    return NextResponse.json(
      { error: "Only verified paid orders can be refunded." },
      { status: 400 }
    );
  }

  const refundAmount = parsed.data.amount_inr ?? order.total_inr;
  if (refundAmount > order.total_inr) {
    return NextResponse.json(
      { error: `Refund amount cannot exceed ₹${order.total_inr}.` },
      { status: 422 }
    );
  }

  const refund: RefundRecord = {
    id: `refrec-${Date.now()}`,
    refund_id: `rfnd_${order.is_sandbox ? "sbx_" : ""}${crypto.randomBytes(6).toString("hex")}`,
    order_id: order.order_id,
    payment_id: order.provider_payment_id,
    amount_inr: refundAmount,
    reason: parsed.data.reason,
    status: "processed",
    requested_by: auth.user.email,
    is_sandbox: order.is_sandbox,
    created_at: new Date().toISOString(),
  };

  persistServerDb({
    ...db,
    paymentOrders: db.paymentOrders.map((o) =>
      o.order_id === order.order_id ? { ...o, status: "refunded" as const } : o
    ),
    invoices: db.invoices.map((i) =>
      i.order_id === order.order_id ? { ...i, status: "refunded" as const } : i
    ),
    refunds: [refund, ...db.refunds],
    notifications: [
      {
        id: `not-ref-${Date.now()}`,
        user_id: order.user_id,
        title: `Refund processed: ${order.description}`,
        message: `${order.is_sandbox ? "[Sandbox] " : ""}Refund ${refund.refund_id} of ₹${refund.amount_inr.toLocaleString("en-IN")} issued.`,
        category: "system",
        is_read: false,
        created_at: refund.created_at,
      },
      ...db.notifications,
    ],
  });

  appendAuditLog(
    req,
    auth.user,
    "PAYMENT_REFUND_PROCESSED",
    "payment_order",
    order.order_id,
    `Issued ${order.is_sandbox ? "sandbox" : "live"} refund ${refund.refund_id} (₹${refund.amount_inr}): ${refund.reason}`
  );
  metric("billing.refund_processed", 1, { sandbox: String(order.is_sandbox) });
  return NextResponse.json({ refund }, { status: 201 });
}
