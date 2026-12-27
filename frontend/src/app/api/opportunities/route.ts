import { metric } from "@vercel/functions";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, requireRole } from "@/lib/server/auth";
import { paginateArray, parsePaginationParams } from "@/lib/server/security";
import { loadServerDb, persistServerDb } from "@/lib/server/store";
import { OpportunityCreateSchema } from "@/lib/server/validation";
import type { Opportunity } from "@/lib/types";

export async function GET(req: Request) {
  const actor = await getAuthenticatedUser(req);
  const db = loadServerDb();
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const q = searchParams.get("q")?.toLowerCase() || "";

  let list = db.opportunities;
  if (!actor || actor.role === "student" || actor.role === "college") {
    list = list.filter(
      (o) => o.moderation_status === "approved" && o.status === "open"
    );
  } else if (actor.role === "company") {
    const comp = db.companies.find((c) => c.user_id === actor.id);
    list = list.filter(
      (o) =>
        (o.moderation_status === "approved" && o.status === "open") ||
        (comp && o.company_id === comp.id)
    );
  }

  if (type && type !== "all") {
    list = list.filter((o) => o.opportunity_type === type);
  }
  if (q) {
    list = list.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.company_name.toLowerCase().includes(q) ||
        o.required_skills.some((s) => s.toLowerCase().includes(q))
    );
  }

  const sorted = [...list].sort((a, b) => {
    const scoreA = (a.is_sponsored ? 2 : 0) + (a.is_featured ? 1 : 0);
    const scoreB = (b.is_sponsored ? 2 : 0) + (b.is_featured ? 1 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.created_at.localeCompare(a.created_at);
  });

  const { page, limit } = parsePaginationParams(req, 50, 100);
  const paged = paginateArray(sorted, page, limit);
  return NextResponse.json({ opportunities: paged.items, pagination: paged.pagination });
}

export async function POST(req: Request) {
  const auth = await requireRole(req, ["company", "admin"]);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = OpportunityCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid opportunity data." },
      { status: 422 }
    );
  }

  const db = loadServerDb();
  const company =
    db.companies.find((c) => c.user_id === auth.user.id) ||
    (auth.user.role === "admin" ? db.companies[0] : undefined);
  if (!company) {
    return NextResponse.json({ error: "Company profile required." }, { status: 404 });
  }

  const d = parsed.data;
  const created: Opportunity = {
    id: `opp-${Date.now()}`,
    company_id: company.id,
    company_name: company.company_name,
    company_verified: company.verified_badge,
    title: d.title,
    opportunity_type: d.opportunity_type,
    location: d.location,
    work_mode: d.work_mode,
    stipend_or_ctc: d.stipend_or_ctc,
    duration: d.duration,
    required_skills: d.required_skills,
    description: d.description,
    problem_statement: d.problem_statement,
    status: "open",
    moderation_status: company.verified_badge ? "approved" : "pending",
    applicants_count: 0,
    deadline: d.deadline,
    created_at: new Date().toISOString(),
  };

  persistServerDb({
    ...db,
    opportunities: [created, ...db.opportunities],
    companies: db.companies.map((c) =>
      c.id === company.id
        ? { ...c, active_opportunities_count: c.active_opportunities_count + 1 }
        : c
    ),
  });

  metric("opportunities.created", 1, { type: created.opportunity_type });
  return NextResponse.json({ opportunity: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(req, ["company", "admin"]);
  if (!auth.ok) return auth.response;

  let body: { id?: string; status?: Opportunity["status"] };
  try {
    body = (await req.json()) as { id?: string; status?: Opportunity["status"] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.id || !body.status) {
    return NextResponse.json({ error: "id and status are required." }, { status: 422 });
  }

  const db = loadServerDb();
  const target = db.opportunities.find((o) => o.id === body.id);
  if (!target) {
    return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
  }

  if (auth.user.role === "company") {
    const comp = db.companies.find((c) => c.user_id === auth.user.id);
    if (!comp || target.company_id !== comp.id) {
      return NextResponse.json(
        { error: "Forbidden: you can only modify your own company listings." },
        { status: 403 }
      );
    }
  }

  const updated = { ...target, status: body.status };
  persistServerDb({
    ...db,
    opportunities: db.opportunities.map((o) => (o.id === target.id ? updated : o)),
  });

  metric("opportunities.status_updated", 1, { status: body.status });
  return NextResponse.json({ opportunity: updated });
}
