import { NextResponse } from "next/server";
import { getBillingProviderConfig } from "@/lib/server/billing";
import { loadServerDb } from "@/lib/server/store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const audience = searchParams.get("audience");
  const db = loadServerDb();
  const cfg = getBillingProviderConfig();

  const plans = db.pricingPlans
    .filter((p) => p.is_active && (!audience || p.audience === audience))
    .sort((a, b) => a.sort_order - b.sort_order);

  const addons = db.billingAddons.filter(
    (a) => a.is_active && (!audience || a.audience === audience)
  );

  return NextResponse.json({
    plans,
    addons,
    currency: "INR",
    gst_rate_pct: cfg.gstRatePct,
    live_payments_enabled: cfg.livePaymentsEnabled,
    provider_mode: cfg.providerMode,
  });
}
