import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { logServerEvent } from "@/lib/server/logger";
import {
  activatePaidOrder,
  verifyRazorpayPaymentSignature,
} from "@/lib/server/billing";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { BillingVerifySchema } from "@/lib/server/validation";

export async function POST(req: Request) {
  const auth = await requireRole(req, ["student", "company", "college", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = BillingVerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payment verification fields." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const order = db.paymentOrders.find((o) => o.order_id === parsed.data.order_id);
  if (!order) {
    return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  }

  if (auth.user.role !== "admin" && order.user_id !== auth.user.id) {
    return NextResponse.json(
      { error: "Forbidden: cannot verify another account's payment order." },
      { status: 403 }
    );
  }

  // Strictly verify HMAC-SHA256 signature on server (never trust client success claims!)
  const signatureValid = verifyRazorpayPaymentSignature(
    parsed.data.order_id,
    parsed.data.razorpay_payment_id,
    parsed.data.razorpay_signature
  );
  if (!signatureValid) {
    appendAuditLog(
      req,
      auth.user,
      "PAYMENT_SIGNATURE_INVALID",
      "payment_order",
      order.order_id,
      `Rejected invalid Razorpay signature for payment ref ${parsed.data.razorpay_payment_id}.`
    );
    logServerEvent("warn", "payment_signature_invalid", {
      order_id: order.order_id,
      user_id: auth.user.id,
    });
    metric("billing.payment_verified", 1, { outcome: "invalid_signature" });
    return NextResponse.json(
      { error: "Payment signature verification failed. Transaction not activated." },
      { status: 400 }
    );
  }

  const activation = activatePaidOrder(
    db,
    order.order_id,
    parsed.data.razorpay_payment_id,
    true
  );
  if (activation.error) {
    return NextResponse.json({ error: activation.error }, { status: 409 });
  }

  persistServerDb(activation.nextDb);

  if (!activation.alreadyProcessed) {
    appendAuditLog(
      req,
      auth.user,
      "PAYMENT_VERIFIED_ACTIVATED",
      "payment_order",
      order.order_id,
      `Verified ${order.is_sandbox ? "sandbox" : "live"} payment ${parsed.data.razorpay_payment_id} (₹${order.total_inr}).`
    );
  }

  metric("billing.payment_verified", 1, {
    outcome: activation.alreadyProcessed ? "idempotent_replay" : "activated",
    sandbox: String(order.is_sandbox),
  });

  return NextResponse.json({
    ok: true,
    already_processed: activation.alreadyProcessed,
    order: activation.order,
    invoice: activation.invoice,
    subscription: activation.subscription,
  });
}
