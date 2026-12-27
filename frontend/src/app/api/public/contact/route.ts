import crypto from "node:crypto";
import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { logServerEvent } from "@/lib/server/logger";
import { checkRateLimit, getClientIdentifier } from "@/lib/server/rate-limit";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { ContactEnquirySchema } from "@/lib/server/validation";
import type { PartnershipEnquiry, PartnershipType } from "@/lib/types";

export async function POST(req: Request) {
  const ip = getClientIdentifier(req);
  const rl = checkRateLimit(`contact:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    metric("public.contact_submitted", 1, { outcome: "rate_limited" });
    return NextResponse.json(
      { error: "Too many messages submitted. Please wait a minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ContactEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid contact fields." },
      { status: 422 }
    );
  }

  const d = parsed.data;
  const mappedType: PartnershipType =
    d.topic === "college" ? "college" : d.topic === "company" ? "company" : "contact";

  const refId = `CE-ENQ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const record: PartnershipEnquiry = {
    id: `enq-${Date.now()}`,
    reference_id: refId,
    enquiry_type: mappedType,
    stage: "new",
    full_name: d.name,
    email: d.email,
    organisation_name: d.organisation,
    city: d.city || "Bengaluru",
    role_title: "",
    cohort_or_team_size: "",
    target_timeline: "",
    source_channel: `contact:${d.topic}`,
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
  });

  logServerEvent("info", "public_contact_received", {
    reference_id: refId,
    type: mappedType,
  });
  metric("public.contact_submitted", 1, { outcome: "success", type: mappedType });

  return NextResponse.json(
    {
      status: "received",
      reference_id: refId,
      enquiry_type: mappedType,
    },
    { status: 201 }
  );
}
