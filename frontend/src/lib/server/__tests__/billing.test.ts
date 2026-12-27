import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  computeOrderAmounts,
  signRazorpayPayment,
  signRazorpayWebhookPayload,
} from "@/lib/server/billing";
import { resetRateLimitsForTests } from "@/lib/server/rate-limit";
import { resetServerDb } from "@/lib/server/store";

import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as plansGet } from "@/app/api/billing/plans/route";
import { GET as billingMeGet } from "@/app/api/billing/me/route";
import { POST as ordersPost } from "@/app/api/billing/orders/route";
import { POST as verifyPost } from "@/app/api/billing/verify/route";
import { POST as failPost } from "@/app/api/billing/fail/route";
import { POST as cancelPost } from "@/app/api/billing/cancel/route";
import { POST as renewPost } from "@/app/api/billing/renew/route";
import { POST as refundPost } from "@/app/api/billing/refund/route";
import { POST as webhookPost } from "@/app/api/billing/webhooks/razorpay/route";
import { GET as invoiceGet } from "@/app/api/billing/invoices/[id]/route";
import { GET as adminRevenueGet } from "@/app/api/admin/revenue/route";
import { PATCH as adminPricingPatch } from "@/app/api/admin/pricing/route";
import { GET as oppsGet } from "@/app/api/opportunities/route";
import { POST as mentorPost } from "@/app/api/ai/mentor/route";

process.env.CE_SERVER_DB_PATH = path.join(
  os.tmpdir(),
  `ce-billing-test-db-${process.pid}.json`
);
process.env.SESSION_COOKIE_SECRET = "billing-test-session-secret";
process.env.VERCEL_ENV = "preview";
process.env.RAZORPAY_MODE = "sandbox_local";
process.env.LIVE_PAYMENTS_ENABLED = "false";
process.env.SESSION_COOKIE_SECRET = "billing-test-session-secret";
process.env.VERCEL_ENV = "preview";

async function loginAs(email: string, password = "PilotDemo#2026") {
  const res = await loginPost(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  );
  expect(res.status).toBe(200);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

describe("Stage 5 Monetisation & Razorpay Billing API", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetServerDb();
  });

  afterAll(() => {
    if (process.env.CE_SERVER_DB_PATH && fs.existsSync(process.env.CE_SERVER_DB_PATH)) {
      fs.rmSync(process.env.CE_SERVER_DB_PATH, { force: true });
    }
  });

  it("exposes all 8 configurable plans across student, company, and college", async () => {
    const res = await plansGet(new Request("http://localhost:3000/api/billing/plans"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.plans.length).toBe(8);
    expect(json.live_payments_enabled).toBe(false);
    expect(json.provider_mode).toBe("razorpay_sandbox_local");
    expect(json.plans.map((p: { slug: string }) => p.slug)).toEqual(
      expect.arrayContaining([
        "student_free",
        "student_premium",
        "company_starter",
        "company_growth",
        "company_enterprise",
        "college_campus",
        "college_institution_pro",
        "college_institution_enterprise",
      ])
    );
  });

  it("enforces role boundaries on plans, refunds, revenue analytics, and pricing updates", async () => {
    const stuToken = await loginAs("aarav.mehta@campus.edu.in");

    // Student cannot subscribe to Company Growth plan
    const crossPlan = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "subscription",
          plan_slug: "company_growth",
          billing_cycle: "monthly",
        }),
      })
    );
    expect(crossPlan.status).toBe(403);

    // Student cannot view admin revenue or update pricing or trigger refunds
    expect(
      (
        await adminRevenueGet(
          new Request("http://localhost:3000/api/admin/revenue", {
            headers: { authorization: `Bearer ${stuToken}` },
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await adminPricingPatch(
          new Request("http://localhost:3000/api/admin/pricing", {
            method: "PATCH",
            headers: {
              authorization: `Bearer ${stuToken}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({ slug: "student_premium", monthly_price_inr: 1 }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await refundPost(
          new Request("http://localhost:3000/api/billing/refund", {
            method: "POST",
            headers: {
              authorization: `Bearer ${stuToken}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({ order_id: "order_x", reason: "unauthorized attempt" }),
          })
        )
      ).status
    ).toBe(403);
  });

  it("computes GST server-side, verifies HMAC signatures, blocks tampering, prevents duplicate invoicing, and upgrades AI quota", async () => {
    const stuToken = await loginAs("aarav.mehta@campus.edu.in");

    const amounts = computeOrderAmounts(299, 18);
    expect(amounts.gst_inr).toBe(54);
    expect(amounts.total_inr).toBe(353);
    expect(amounts.amount_paise).toBe(35300);

    // Attempt to tamper with price in request payload (ignored by Zod/server)
    const createRes = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "subscription",
          plan_slug: "student_premium",
          billing_cycle: "monthly",
          amount_inr: 1,
          idempotency_key: "idem_stu_prem_1",
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.order.subtotal_inr).toBe(299);
    expect(created.order.total_inr).toBe(353);
    expect(created.sandbox_checkout_preview.razorpay_signature).toBeTruthy();

    // Idempotent duplicate order submit returns identical order
    const dupRes = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "subscription",
          plan_slug: "student_premium",
          billing_cycle: "monthly",
          idempotency_key: "idem_stu_prem_1",
        }),
      })
    );
    const dupJson = await dupRes.json();
    expect(dupJson.duplicate_prevented).toBe(true);
    expect(dupJson.order.order_id).toBe(created.order.order_id);

    // Reject tampered signature
    const badVerify = await verifyPost(
      new Request("http://localhost:3000/api/billing/verify", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: created.order.order_id,
          razorpay_payment_id: created.sandbox_checkout_preview.razorpay_payment_id,
          razorpay_signature: "tampered_invalid_signature_0000",
        }),
      })
    );
    expect(badVerify.status).toBe(400);

    // Valid HMAC verification activates subscription and creates GST invoice
    const okVerify = await verifyPost(
      new Request("http://localhost:3000/api/billing/verify", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: created.order.order_id,
          razorpay_payment_id: created.sandbox_checkout_preview.razorpay_payment_id,
          razorpay_signature: created.sandbox_checkout_preview.razorpay_signature,
        }),
      })
    );
    expect(okVerify.status).toBe(200);
    const verified = await okVerify.json();
    expect(verified.subscription.plan_slug).toBe("student_premium");
    expect(verified.invoice.invoice_number).toMatch(/^CE-INV-\d{4}-0001$/);

    // Replaying verification must remain idempotent (no duplicate invoice)
    const replayVerify = await verifyPost(
      new Request("http://localhost:3000/api/billing/verify", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: created.order.order_id,
          razorpay_payment_id: created.sandbox_checkout_preview.razorpay_payment_id,
          razorpay_signature: created.sandbox_checkout_preview.razorpay_signature,
        }),
      })
    );
    const replayJson = await replayVerify.json();
    expect(replayJson.already_processed).toBe(true);
    expect(replayJson.invoice.invoice_number).toBe(verified.invoice.invoice_number);

    // Student Premium receives expanded AI mentor hourly quota (60/hr)
    const mentorRes = await mentorPost(
      new Request("http://localhost:3000/api/ai/mentor", {
        method: "POST",
        headers: {
          authorization: `Bearer ${stuToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          mode: "career_paths",
          target_role: "Backend Systems Engineer",
          interests: ["APIs"],
          prompt: "Outline my next project.",
        }),
      })
    );
    const mentorJson = await mentorRes.json();
    expect(mentorJson.usage.limit_per_hour).toBe(60);

    // HTML invoice access works for owner, blocked (403) for another account
    const ownerInv = await invoiceGet(
      new Request(`http://localhost:3000/api/billing/invoices/${verified.invoice.id}?format=html`, {
        headers: { authorization: `Bearer ${stuToken}` },
      }),
      { params: Promise.resolve({ id: verified.invoice.id }) }
    );
    expect(ownerInv.status).toBe(200);
    expect(await ownerInv.text()).toContain("SANDBOX");

    const compToken = await loginAs("hiring@aravindmobility.in");
    const otherInv = await invoiceGet(
      new Request(`http://localhost:3000/api/billing/invoices/${verified.invoice.id}`, {
        headers: { authorization: `Bearer ${compToken}` },
      }),
      { params: Promise.resolve({ id: verified.invoice.id }) }
    );
    expect(otherInv.status).toBe(403);
  });

  it("handles webhook signature validation, duplicate replay deduplication, sponsored listings, failure, renewal, cancel, refund, and dynamic admin pricing", async () => {
    const compToken = await loginAs("hiring@aravindmobility.in");
    const adminToken = await loginAs("ops@careerecosystem.in");

    // 1. Admin updates pricing dynamically and verifies /api/billing/plans reflects it immediately
    const pricePatch = await adminPricingPatch(
      new Request("http://localhost:3000/api/admin/pricing", {
        method: "PATCH",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          slug: "company_growth",
          monthly_price_inr: 16000,
          trial_days: 7,
        }),
      })
    );
    expect(pricePatch.status).toBe(200);

    const plansRes = await plansGet(
      new Request("http://localhost:3000/api/billing/plans?audience=company")
    );
    const growthPlan = (await plansRes.json()).plans.find(
      (p: { slug: string }) => p.slug === "company_growth"
    );
    expect(growthPlan.monthly_price_inr).toBe(16000);
    expect(growthPlan.trial_days).toBe(7);

    // 2. Company purchases Sponsored Problem Exchange Challenge boost on opp-1
    const boostOrderRes = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "sponsored_challenge",
          opportunity_id: "opp-1",
        }),
      })
    );
    expect(boostOrderRes.status).toBe(201);
    const boostOrder = (await boostOrderRes.json()).order;

    // Invalid webhook signature rejected with 401
    const whBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_001",
            order_id: boostOrder.order_id,
          },
        },
      },
    });
    const badWh = await webhookPost(
      new Request("http://localhost:3000/api/billing/webhooks/razorpay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-razorpay-event-id": "evt_test_001",
          "x-razorpay-signature": "invalid_sig",
        },
        body: whBody,
      })
    );
    expect(badWh.status).toBe(401);

    // Valid webhook captures payment & sponsors opportunity
    const validSig = signRazorpayWebhookPayload(whBody);
    const okWh = await webhookPost(
      new Request("http://localhost:3000/api/billing/webhooks/razorpay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-razorpay-event-id": "evt_test_001",
          "x-razorpay-signature": validSig,
        },
        body: whBody,
      })
    );
    expect(okWh.status).toBe(200);

    // Duplicate webhook event ID ignored idempotently
    const dupWh = await webhookPost(
      new Request("http://localhost:3000/api/billing/webhooks/razorpay", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-razorpay-event-id": "evt_test_001",
          "x-razorpay-signature": validSig,
        },
        body: whBody,
      })
    );
    expect((await dupWh.json()).duplicate_ignored).toBe(true);

    // Opportunity now carries Sponsored badge and sorts to top
    const oppsJson = await (
      await oppsGet(new Request("http://localhost:3000/api/opportunities"))
    ).json();
    expect(oppsJson.opportunities[0].id).toBe("opp-1");
    expect(oppsJson.opportunities[0].is_sponsored).toBe(true);
    expect(oppsJson.opportunities[0].sponsorship_label).toBe("Sponsored");

    // 3. Payment failure handling
    const failOrdRes = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "subscription",
          plan_slug: "company_growth",
          billing_cycle: "monthly",
        }),
      })
    );
    const failOrd = (await failOrdRes.json()).order;
    const failedRes = await failPost(
      new Request("http://localhost:3000/api/billing/fail", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: failOrd.order_id,
          failure_reason: "Insufficient funds in sandbox test card.",
        }),
      })
    );
    expect((await failedRes.json()).order.status).toBe("failed");

    // 4. Renewal success -> Renewal failure (past_due) -> Cancel
    const meData = await (
      await billingMeGet(
        new Request("http://localhost:3000/api/billing/me", {
          headers: { authorization: `Bearer ${compToken}` },
        })
      )
    ).json();
    const subId = meData.subscription.id;

    // Activate via valid signature first so company has an active paid subscription
    const actOrdRes = await ordersPost(
      new Request("http://localhost:3000/api/billing/orders", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          purpose: "subscription",
          plan_slug: "company_growth",
          billing_cycle: "monthly",
        }),
      })
    );
    const actOrd = (await actOrdRes.json()).order;
    await verifyPost(
      new Request("http://localhost:3000/api/billing/verify", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: actOrd.order_id,
          razorpay_payment_id: "pay_sbx_growth_ok",
          razorpay_signature: signRazorpayPayment(actOrd.order_id, "pay_sbx_growth_ok"),
        }),
      })
    );

    const renOk = await renewPost(
      new Request("http://localhost:3000/api/billing/renew", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ subscription_id: subId, simulate_outcome: "paid" }),
      })
    );
    expect((await renOk.json()).ok).toBe(true);

    const renFail = await renewPost(
      new Request("http://localhost:3000/api/billing/renew", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ subscription_id: subId, simulate_outcome: "failed" }),
      })
    );
    expect((await renFail.json()).subscription.status).toBe("past_due");

    const cancelRes = await cancelPost(
      new Request("http://localhost:3000/api/billing/cancel", {
        method: "POST",
        headers: {
          authorization: `Bearer ${compToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ subscription_id: subId, immediate: true }),
      })
    );
    expect((await cancelRes.json()).subscription.status).toBe("cancelled");

    // 5. Admin issues refund & inspects real DB revenue analytics
    const refRes = await refundPost(
      new Request("http://localhost:3000/api/billing/refund", {
        method: "POST",
        headers: {
          authorization: `Bearer ${adminToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          order_id: boostOrder.order_id,
          reason: "Sandbox refund verification test.",
        }),
      })
    );
    expect(refRes.status).toBe(201);

    const revRes = await adminRevenueGet(
      new Request("http://localhost:3000/api/admin/revenue", {
        headers: { authorization: `Bearer ${adminToken}` },
      })
    );
    expect(revRes.status).toBe(200);
    const revJson = await revRes.json();
    // Live revenue remains strictly 0 while only sandbox transactions occurred!
    expect(revJson.metrics.verified_live_revenue_inr).toBe(0);
    expect(revJson.metrics.sandbox_revenue_inr).toBeGreaterThan(0);
    // 1 failed checkout order + 1 failed simulated renewal debit = 2 failed orders
    expect(revJson.metrics.failed_payments_count).toBe(2);
    expect(revJson.metrics.refund_count).toBe(1);
    expect(revJson.metrics.cancelled_subscriptions).toBe(1);
    expect(revJson.webhook_events.length).toBe(1);
  });
});
