import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { logServerEvent } from "@/lib/server/logger";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { PartnershipEnquirySchema } from "@/lib/server/validation";
import type { PartnershipEnquiry } from "@/lib/types";

export async function POST(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`partnership:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    metric("public.partnership_submitted", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many submissions from this IP. Please retry in a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = PartnershipEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid partnership enquiry." },
      { status: 422 }
    );
  }

  const d = parsed.data;
  const refId = `CE-PRT-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const nowIso = new Date().toISOString();

  const record: PartnershipEnquiry = {
    id: `prt-${Date.now()}`,
    reference_id: refId,
    enquiry_type: d.enquiry_type,
    stage: "new",
    full_name: d.full_name,
    email: d.email,
    organisation_name: d.organisation_name,
    city: d.city || "Bengaluru",
    role_title: d.role_title,
    cohort_or_team_size: d.cohort_or_team_size,
    target_timeline: d.target_timeline,
    source_channel: d.source_channel,
    message: d.message,
    owner_email: "",
    crm_notes: "",
    consent_accepted: true,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const db = loadServerDb();
  persistServerDb({
    ...db,
    partnershipEnquiries: [record, ...db.partnershipEnquiries],
    notifications: [
      {
        id: `not-prt-${Date.now()}`,
        user_id: "usr-admin-1",
        title: `New ${d.enquiry_type} enquiry (${d.city})`,
        message: `${d.full_name}${d.organisation_name ? ` — ${d.organisation_name}` : ""} submitted ref ${refId}.`,
        category: "system",
        is_read: false,
        created_at: nowIso,
      },
      ...db.notifications,
    ],
  });

  logServerEvent("info", "partnership_enquiry_created", {
    reference_id: refId,
    enquiry_type: d.enquiry_type,
    city: d.city,
  });
  metric("public.partnership_submitted", 1, {
    outcome: "success",
    type: d.enquiry_type,
  });

  return NextResponse.json(
    {
      status: "received",
      reference_id: refId,
      enquiry_type: d.enquiry_type,
      stage: record.stage,
    },
    { status: 201 }
  );
}
