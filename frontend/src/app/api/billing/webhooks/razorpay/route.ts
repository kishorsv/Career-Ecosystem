import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import {
  activatePaidOrder,
  verifyRazorpayWebhookSignature,
} from "@/lib/server/billing";
import { logServerEvent } from "@/lib/server/logger";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import type { RefundRecord, WebhookEventRecord } from "@/lib/types";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        error_description?: string;
        amount?: number;
      };
    };
    refund?: {
      entity?: {
        id?: string;
        payment_id?: string;
        order_id?: string;
        amount?: number;
        notes?: { reason?: string };
      };
    };
    subscription?: {
      entity?: {
        id?: string;
      };
    };
  };
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");
  const eventId =
    req.headers.get("x-razorpay-event-id") || `evt_missing_${Date.now()}`;

  // 1. Validate raw HMAC-SHA256 webhook signature before inspecting payload
  const sigValid = verifyRazorpayWebhookSignature(rawBody, signature);
  if (!sigValid) {
    logServerEvent("warn", "webhook_signature_invalid", {
      event_id: eventId,
    });
    metric("billing.webhook_received", 1, { outcome: "invalid_signature" });
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }

  let parsed: RazorpayWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 });
  }

  const eventType = parsed.event || "unknown";
  const db = loadServerDb();

  // 2. Deduplicate retried webhook deliveries using event_id
  if (db.webhookEvents.some((e) => e.event_id === eventId)) {
    metric("billing.webhook_received", 1, { outcome: "duplicate_ignored", event: eventType });
    return NextResponse.json({ ok: true, duplicate_ignored: true, event_id: eventId });
  }

  let nextDb = db;
  let summary = `Event ${eventType} processed.`;

  if (eventType === "payment.captured" || eventType === "subscription.charged") {
    const orderId = parsed.payload?.payment?.entity?.order_id;
    const paymentId = parsed.payload?.payment?.entity?.id || `pay_wh_${Date.now()}`;
    if (orderId) {
      const act = activatePaidOrder(nextDb, orderId, paymentId, true);
      if (!act.error) {
        nextDb = act.nextDb;
        summary = act.alreadyProcessed
          ? `Order ${orderId} already captured (idempotent).`
          : `Captured ${orderId} via webhook (${paymentId}).`;
      } else {
        summary = `Order ${orderId} skipped: ${act.error}`;
      }
    }
  } else if (eventType === "payment.failed") {
    const orderId = parsed.payload?.payment?.entity?.order_id;
    const reason =
      parsed.payload?.payment?.entity?.error_description || "Webhook reported payment failure.";
    if (orderId) {
      nextDb = {
        ...nextDb,
        paymentOrders: nextDb.paymentOrders.map((o) =>
          o.order_id === orderId && o.status !== "paid" && o.status !== "refunded"
            ? { ...o, status: "failed" as const, failure_reason: reason }
            : o
        ),
      };
      summary = `Marked order ${orderId} failed.`;
    }
  } else if (eventType === "refund.processed") {
    const rf = parsed.payload?.refund?.entity;
    const orderId =
      rf?.order_id ||
      nextDb.paymentOrders.find((o) => o.provider_payment_id === rf?.payment_id)?.order_id;
    if (orderId && rf?.id && !nextDb.refunds.some((r) => r.refund_id === rf.id)) {
      const order = nextDb.paymentOrders.find((o) => o.order_id === orderId);
      if (order) {
        const refRow: RefundRecord = {
          id: `refrec-${Date.now()}`,
          refund_id: rf.id,
          order_id: orderId,
          payment_id: rf.payment_id,
          amount_inr: Math.round((rf.amount || order.amount_paise) / 100),
          reason: rf.notes?.reason || "Webhook refund processed.",
          status: "processed",
          requested_by: "razorpay-webhook",
          is_sandbox: order.is_sandbox,
          created_at: new Date().toISOString(),
        };
        nextDb = {
          ...nextDb,
          paymentOrders: nextDb.paymentOrders.map((o) =>
            o.order_id === orderId ? { ...o, status: "refunded" as const } : o
          ),
          invoices: nextDb.invoices.map((i) =>
            i.order_id === orderId ? { ...i, status: "refunded" as const } : i
          ),
          refunds: [refRow, ...nextDb.refunds],
        };
        summary = `Recorded refund ${rf.id} for order ${orderId}.`;
      }
    }
  } else if (eventType === "subscription.cancelled") {
    const subRef = parsed.payload?.subscription?.entity?.id;
    if (subRef) {
      nextDb = {
        ...nextDb,
        billingSubscriptions: nextDb.billingSubscriptions.map((s) =>
          s.provider_subscription_id === subRef
            ? { ...s, status: "cancelled" as const, updated_at: new Date().toISOString() }
            : s
        ),
      };
      summary = `Cancelled subscription ref ${subRef}.`;
    }
  }

  const eventRec: WebhookEventRecord = {
    event_id: eventId,
    event_type: eventType,
    provider: "razorpay",
    signature_valid: true,
    payload_summary: summary,
    processed_at: new Date().toISOString(),
  };

  persistServerDb({
    ...nextDb,
    webhookEvents: [eventRec, ...nextDb.webhookEvents].slice(0, 200),
  });

  metric("billing.webhook_received", 1, { outcome: "processed", event: eventType });
  return NextResponse.json({ ok: true, event_id: eventId, summary });
}
