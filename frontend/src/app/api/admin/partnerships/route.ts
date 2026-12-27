import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { appendAuditLog, requireRole } from "@/lib/server/auth";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { PartnershipUpdateSchema } from "@/lib/server/validation";

export async function GET(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "all";
  const stage = searchParams.get("stage") || "all";
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const db = loadServerDb();
  const list = db.partnershipEnquiries.filter((e) => {
    const matchType = type === "all" || e.enquiry_type === type;
    const matchStage = stage === "all" || e.stage === stage;
    const matchQ =
      !q ||
      e.full_name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.organisation_name.toLowerCase().includes(q) ||
      e.city.toLowerCase().includes(q) ||
      e.reference_id.toLowerCase().includes(q);
    return matchType && matchStage && matchQ;
  });

  return NextResponse.json({
    enquiries: list.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    totals: {
      total: db.partnershipEnquiries.length,
      new_count: db.partnershipEnquiries.filter((e) => e.stage === "new").length,
      active_partners: db.partnershipEnquiries.filter((e) => e.stage === "active_partner").length,
      pilot_proposed: db.partnershipEnquiries.filter((e) => e.stage === "pilot_proposed").length,
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = PartnershipUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid CRM update payload." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const target = db.partnershipEnquiries.find((e) => e.id === parsed.data.id);
  if (!target) {
    return NextResponse.json({ error: "Partnership enquiry not found." }, { status: 404 });
  }

  const updated = {
    ...target,
    stage: parsed.data.stage ?? target.stage,
    owner_email: parsed.data.owner_email ?? target.owner_email,
    crm_notes: parsed.data.crm_notes ?? target.crm_notes,
    updated_at: new Date().toISOString(),
  };

  persistServerDb({
    ...db,
    partnershipEnquiries: db.partnershipEnquiries.map((e) =>
      e.id === target.id ? updated : e
    ),
  });

  appendAuditLog(
    req,
    auth.user,
    "ADMIN_PARTNERSHIP_UPDATED",
    "partnership_enquiry",
    target.reference_id,
    `Updated ${target.enquiry_type} (${target.organisation_name || target.full_name}) to stage=${updated.stage}.`
  );
  metric("admin.partnership_updated", 1, {
    stage: updated.stage,
    type: updated.enquiry_type,
  });

  return NextResponse.json({ enquiry: updated });
}
