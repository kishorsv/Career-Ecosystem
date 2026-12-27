import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingFailSchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingFailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid failure payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const order = db.paymentOrders.find((o) => o.order_id === parsed.data.order_id);
  if (!order) {
    return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  }
  if (auth.user.role !== "admin" && order.user_id !== auth.user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  if (order.status === "paid" || order.status === "refunded") {
    return NextResponse.json(
      { error: "Paid or refunded orders cannot be marked failed." },
      { status: 409 }
    );
  }

  const updated = {
    ...order,
    status: "failed" as const,
    failure_reason: parsed.data.failure_reason,
  };

  persistServerDb({
    ...db,
    paymentOrders: db.paymentOrders.map((o) =>
      o.order_id === order.order_id ? updated : o
    ),
  });

  appendAuditLog(
    req,
    auth.user,
    "PAYMENT_FAILED",
    "payment_order",
    order.order_id,
    `Payment failed: ${parsed.data.failure_reason}`
  );
  metric("billing.payment_failed", 1, { sandbox: String(order.is_sandbox) });
  return NextResponse.json({ order: updated });
}
