import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { PricingPlanUpdateSchema } from "@/lib/server/validation";

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = PricingPlanUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid pricing plan update." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const existing = db.pricingPlans.find((p) => p.slug === parsed.data.slug);
  if (!existing) {
    return NextResponse.json({ error: "Pricing plan not found." }, { status: 404 });
  }

  const updated = {
    ...existing,
    tier_name: parsed.data.tier_name ?? existing.tier_name,
    tagline: parsed.data.tagline ?? existing.tagline,
    monthly_price_inr: parsed.data.monthly_price_inr ?? existing.monthly_price_inr,
    annual_price_inr: parsed.data.annual_price_inr ?? existing.annual_price_inr,
    trial_days: parsed.data.trial_days ?? existing.trial_days,
    is_featured: parsed.data.is_featured ?? existing.is_featured,
    is_active: parsed.data.is_active ?? existing.is_active,
    features: parsed.data.features ?? existing.features,
    updated_at: new Date().toISOString(),
  };

  persistServerDb({
    ...db,
    pricingPlans: db.pricingPlans.map((p) =>
      p.slug === existing.slug ? updated : p
    ),
  });

  appendAuditLog(
    req,
    auth.user,
    "ADMIN_PRICING_UPDATED",
    "pricing_plan",
    existing.slug,
    `Updated ${updated.audience} ${updated.tier_name}: ₹${updated.monthly_price_inr}/mo, ₹${updated.annual_price_inr}/yr, trial=${updated.trial_days}d.`
  );
  metric("admin.pricing_updated", 1, { audience: updated.audience });
  return NextResponse.json({ plan: updated });
}
